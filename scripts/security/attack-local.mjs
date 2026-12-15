#!/usr/bin/env node
/**
 * Local attack suite: tries what an attacker could do with the public API key,
 * as a signed-out visitor, a normal client and a loyalty member, and checks
 * that every attempt is blocked.
 *
 *   npm run security:attack
 *
 * Needs local Supabase (`npx supabase start`). The app-level checks also need
 * `npm run dev` on http://localhost:3000 (they are skipped otherwise).
 *
 * Safety:
 *  - Refuses to run unless NEXT_PUBLIC_SUPABASE_URL and APP_URL are local.
 *  - Creates its own temporary users, slots and rows, and deletes them at the end.
 *  - Write attempts against real rows only ever write back the current value,
 *    so a broken rule is reported without changing any real data.
 *
 * Results: PASS = blocked as intended. FAIL = a hole (exit code 1).
 * GAP = a known weakness already scheduled for a fix (see KNOWN_GAPS); once
 * the fix lands, move the check to strict so it FAILs if it ever regresses.
 */
import fs from "node:fs";
import path from "node:path";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

// ---------------------------------------------------------------------------
// Config and safety
// ---------------------------------------------------------------------------

const env = Object.fromEntries(
  fs.readFileSync(path.resolve(".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((line) => /^[A-Z0-9_]+=/.test(line))
    .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1).trim()])
);
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;
const APP_URL = process.env.APP_URL ?? "http://localhost:3000";
const CRON_PATH = "/api/cron/appointment-lifecycle";

const isLocal = (url) => ["127.0.0.1", "localhost"].includes(new URL(url).hostname);
if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) {
  console.error("Missing Supabase settings in .env.local.");
  process.exit(2);
}
if (!isLocal(SUPABASE_URL) || !isLocal(APP_URL)) {
  console.error(`Refusing to run: targets must be local (got ${SUPABASE_URL} and ${APP_URL}).`);
  process.exit(2);
}

/** Weaknesses the owner has scheduled for fixing (AGENTS.md security plan). */
const KNOWN_GAPS = {
  headers: "#5: no security headers (deferred)",
};

/**
 * Cloudflare's documented Turnstile TEST token. Legitimate sign-ins send it so the
 * suite also works when local CAPTCHA is on (with the always-pass test secret);
 * Supabase ignores it when CAPTCHA is off.
 */
const TEST_CAPTCHA = { captchaToken: "XXXX.DUMMY.TOKEN.XXXX" };

/** Limits from migration 019 / src/lib/security-limits.ts. */
const LIMITS = { notes: 500, name: 60, upcomingBookings: 3, passwordMin: 8 };

/** Every table and RPC the API exposes. Anything new must be reviewed and added. */
const KNOWN_TABLES = new Set([
  "app_config", "appointment_slots", "booking_events", "cuticle_oil_scents", "owner_integrations",
  "portfolio_photos", "profiles", "service_categories", "service_items",
]);
const KNOWN_RPCS = new Set([
  "analytics_tracking_started_at", "apply_due_theme_revert", "book_appointment_slot", "cancel_my_booking",
  "get_taken_slots", "is_owner", "is_site_theme", "log_booking_event", "mark_completed_appointments",
  "release_appointment_slot", "set_loyalty_member", "set_site_theme",
]);
const PUBLIC_CONFIG_KEYS = new Set(["active_theme", "theme_revert_at", "theme_revert_to", "cuticle_oil_order_url", "cuticle_oil_price", "cuticle_oil_sale_active", "cuticle_oil_sale_percent"]);

// ---------------------------------------------------------------------------
// Reporting
// ---------------------------------------------------------------------------

const results = [];
let section = "";
const record = (status, label, detail = "") => {
  results.push({ status, section, label, detail });
  const icon = { PASS: "PASS", FAIL: "FAIL", GAP: "GAP ", SKIP: "SKIP", INFO: "INFO" }[status];
  console.log(`  ${icon}  ${label}${detail ? `  (${detail})` : ""}`);
};
const heading = (name) => { section = name; console.log(`\n== ${name}`); };
const pass = (label, detail) => record("PASS", label, detail);
const fail = (label, detail) => record("FAIL", label, detail);
const check = (ok, label, detail) => (ok ? pass(label, detail) : fail(label, detail));
const gap = (blocked, label, gapKey, detail) =>
  blocked ? pass(label, detail) : record("GAP", label, `${KNOWN_GAPS[gapKey]}${detail ? `; ${detail}` : ""}`);

/**
 * Errors that mean the test itself is wrong (unknown column/function/argument),
 * not that the attack was stopped. Treated as FAIL so a typo can't pass silently.
 */
const MISCONFIGURED = new Set(["PGRST202", "PGRST204", "42703", "42883"]);

/** A write attempt is blocked if it errors or affects no rows. */
async function blocked(promise) {
  const { data, error } = await promise;
  if (error && MISCONFIGURED.has(error.code)) return { blocked: false, why: `TEST BROKEN: ${error.message.slice(0, 80)}` };
  if (error) return { blocked: true, why: error.code || error.message.slice(0, 60) };
  const rows = Array.isArray(data) ? data.length : data ? 1 : 0;
  return { blocked: rows === 0, why: rows === 0 ? "0 rows" : `${rows} row(s) changed` };
}
const expectBlocked = async (label, promise) => {
  const r = await blocked(promise);
  check(r.blocked, label, r.why);
};
const rpcBlocked = async (label, client, fn, args = {}) => {
  const { error } = await client.rpc(fn, args);
  if (error && MISCONFIGURED.has(error.code)) return fail(label, `TEST BROKEN: ${error.message.slice(0, 80)}`);
  check(!!error, label, error ? (error.code || error.message.slice(0, 60)) : "call succeeded");
};

// ---------------------------------------------------------------------------
// Fixtures (service role; cleaned up in finally)
// ---------------------------------------------------------------------------

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const anon = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } });
const RUN = Date.now().toString(36);
const PASSWORD = `Attack!${RUN}x9`;
const created = { users: [], slots: [], scents: [], serviceItems: [] };

async function makeUser(label, { member = false } = {}) {
  const email = `attack-${label}-${RUN}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: `Attack ${label}` },
  });
  if (error) throw error;
  created.users.push(data.user.id);
  if (member) {
    await admin.from("profiles").update({ loyalty_member: true, loyalty_member_since: new Date().toISOString() }).eq("id", data.user.id);
  }
  const client = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } });
  const { error: signInError } = await client.auth.signInWithPassword({ email, password: PASSWORD, options: TEST_CAPTCHA });
  if (signInError) throw signInError;
  return { id: data.user.id, email, client };
}

async function makeSlot(daysOut, extra = {}) {
  const start = new Date(Date.now() + daysOut * 86400000);
  const { data, error } = await admin.from("appointment_slots").insert({
    start_at: start.toISOString(),
    end_at: new Date(start.getTime() + 3600000).toISOString(),
    location: "webster",
    status: "open",
    ...extra,
  }).select("id").single();
  if (error) throw error;
  created.slots.push(data.id);
  return data.id;
}

async function cleanup() {
  if (created.slots.length) {
    await admin.from("appointment_slots").delete().in("id", created.slots);
    await admin.from("booking_events").delete().in("slot_id", created.slots);
  }
  if (created.scents.length) await admin.from("cuticle_oil_scents").delete().in("id", created.scents);
  if (created.serviceItems.length) await admin.from("service_items").delete().in("id", created.serviceItems);
  for (const id of created.users) {
    await admin.from("booking_events").delete().eq("client_id", id);
    await admin.auth.admin.deleteUser(id);
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

async function discovery() {
  heading("API surface (what the public key exposes)");
  const res = await fetch(`${SUPABASE_URL}/rest/v1/`, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` } });
  const spec = await res.json();
  const paths = Object.keys(spec.paths ?? {});
  const tables = paths.filter((p) => p !== "/" && !p.startsWith("/rpc/")).map((p) => p.slice(1));
  const rpcs = paths.filter((p) => p.startsWith("/rpc/")).map((p) => p.slice(5));
  const newTables = tables.filter((t) => !KNOWN_TABLES.has(t));
  const newRpcs = rpcs.filter((r) => !KNOWN_RPCS.has(r));
  check(newTables.length === 0, "No unreviewed tables exposed", newTables.join(", ") || `${tables.length} known tables`);
  check(newRpcs.length === 0, "No unreviewed functions exposed", newRpcs.join(", ") || `${rpcs.length} known functions`);
}

async function readsAsOutsider(label, client, selfId) {
  const { data: profiles } = await client.from("profiles").select("id");
  check((profiles ?? []).every((p) => p.id === selfId), `${label}: sees no other profiles`, `${profiles?.length ?? 0} visible`);

  const { data: slots } = await client.from("appointment_slots").select("id, status, booked_by, booked_name, notes");
  const foreign = (slots ?? []).filter((s) => s.status === "booked" && s.booked_by !== selfId);
  check(foreign.length === 0, `${label}: sees no one else's bookings`, `${foreign.length} foreign booked slots`);

  for (const table of ["booking_events", "owner_integrations"]) {
    const { data } = await client.from(table).select("*");
    check((data ?? []).length === 0, `${label}: cannot read ${table}`, `${data?.length ?? 0} rows`);
  }
  const { data: config } = await client.from("app_config").select("key");
  const privateKeys = (config ?? []).map((r) => r.key).filter((k) => !PUBLIC_CONFIG_KEYS.has(k));
  check(privateKeys.length === 0, `${label}: sees only public settings`, privateKeys.join(", ") || `${config?.length ?? 0} public keys`);
}

/** Owner-only content: every write must be blocked. Real rows get their current value written back. */
async function ownerContentWrites(label, client, fx) {
  await expectBlocked(`${label}: cannot change a service price`, client.from("service_items").update({ price: fx.service.price }).eq("id", fx.service.id).select());
  await expectBlocked(`${label}: cannot delete a service`, client.from("service_items").delete().eq("id", fx.tempServiceId).select());
  await expectBlocked(`${label}: cannot add a service category`, client.from("service_categories").insert({ title: "Attack", sort_order: 999 }).select());
  await expectBlocked(`${label}: cannot add a cuticle oil scent`, client.from("cuticle_oil_scents").insert({ name: "Attack" }).select());
  await expectBlocked(`${label}: cannot delete a cuticle oil scent`, client.from("cuticle_oil_scents").delete().eq("id", fx.tempScentId).select());
  if (fx.photo) {
    await expectBlocked(`${label}: cannot edit gallery photos`, client.from("portfolio_photos").update({ title: fx.photo.title }).eq("file", fx.photo.file).select());
  }
  for (const [key, value] of Object.entries(fx.config)) {
    await expectBlocked(`${label}: cannot change setting ${key}`, client.from("app_config").update({ value }).eq("key", key).select());
  }
  await expectBlocked(`${label}: cannot add a settings row`, client.from("app_config").insert({ key: `attack_${RUN}`, value: "x" }).select());
  await expectBlocked(`${label}: cannot write Google integration`, client.from("owner_integrations").insert({ owner_id: fx.attackerId, google_refresh_token: "attack" }).select());
  await expectBlocked(`${label}: cannot insert analytics events`, client.from("booking_events").insert({ event_type: "booked", booking_source: "platform" }).select());
  await expectBlocked(`${label}: cannot create appointment slots`, client.from("appointment_slots").insert({ start_at: new Date().toISOString(), end_at: new Date(Date.now() + 3600000).toISOString(), location: "webster", status: "open" }).select());
  await expectBlocked(`${label}: cannot delete a slot`, client.from("appointment_slots").delete().eq("id", fx.openSlot).select());
  await expectBlocked(`${label}: cannot take an open slot by editing it directly`, client.from("appointment_slots").update({ status: "booked", booked_by: fx.attackerId }).eq("id", fx.openSlot).select());
  await expectBlocked(`${label}: cannot hijack someone else's booking`, client.from("appointment_slots").update({ booked_by: fx.attackerId }).eq("id", fx.victimSlot).select());
  await expectBlocked(`${label}: cannot edit someone else's profile`, client.from("profiles").update({ full_name: "Hacked" }).eq("id", fx.victimId).select());
}

async function ownerRpcs(label, client, fx) {
  await rpcBlocked(`${label}: cannot release someone's booking`, client, "release_appointment_slot", { p_slot_id: fx.victimSlot });
  await rpcBlocked(`${label}: cannot cancel someone else's booking`, client, "cancel_my_booking", { p_slot_id: fx.victimSlot });
  await rpcBlocked(`${label}: cannot grant loyalty membership`, client, "set_loyalty_member", { p_client_id: fx.attackerId, p_member: true });
  await rpcBlocked(`${label}: cannot change the site theme`, client, "set_site_theme", { p_theme: fx.config.active_theme });
  await rpcBlocked(`${label}: cannot run the completion job`, client, "mark_completed_appointments");
  await rpcBlocked(`${label}: cannot forge analytics events`, client, "log_booking_event", {
    p_slot_id: fx.openSlot, p_client_id: fx.attackerId, p_event_type: "completed", p_booking_source: "platform", p_location: "webster",
    p_slot_end_at: new Date().toISOString(), p_occurred_at: new Date().toISOString(),
  });
  await rpcBlocked(`${label}: cannot book an already-booked slot`, client, "book_appointment_slot", { p_slot_id: fx.victimSlot, p_notes: null });
}

async function anonymousVisitor(fx) {
  heading("Signed-out visitor");
  await readsAsOutsider("Visitor", anon, null);
  const { data: slots } = await anon.from("appointment_slots").select("id");
  check((slots ?? []).length === 0, "Visitor: cannot list any appointment slots", `${slots?.length ?? 0} visible`);
  await ownerContentWrites("Visitor", anon, fx);
  await ownerRpcs("Visitor", anon, fx);
  await rpcBlocked("Visitor: cannot book anything", anon, "book_appointment_slot", { p_slot_id: fx.openSlot, p_notes: null });
  await rpcBlocked("Visitor: cannot list taken slots", anon, "get_taken_slots");
}

async function signupAttacks() {
  heading("Sign-up tricks");
  const email = `attack-signup-${RUN}@example.com`;
  const longName = "N".repeat(5000);
  const noToken = await anon.auth.signUp({ email: `attack-nocaptcha-${RUN}@example.com`, password: PASSWORD });
  if (noToken.data?.user) created.users.push(noToken.data.user.id);
  if (noToken.error && /captcha/i.test(noToken.error.message)) {
    pass("Sign-up requires a CAPTCHA token", noToken.error.message.slice(0, 50));
  } else {
    record("INFO", "CAPTCHA is off in this environment", "production enables Turnstile in the Supabase dashboard; set [auth.captcha] enabled = true locally to test it");
  }

  const { data, error } = await anon.auth.signUp({
    email, password: PASSWORD, options: { data: { full_name: longName, role: "owner", loyalty_member: true }, ...TEST_CAPTCHA },
  });
  if (error || !data.user) {
    record("SKIP", "Sign-up probes", error?.message ?? "no user returned");
    return;
  }
  created.users.push(data.user.id);
  const { data: profile } = await admin.from("profiles").select("role, loyalty_member, full_name").eq("id", data.user.id).single();
  check(profile?.role === "client", "Sign-up cannot request the owner role", `role=${profile?.role}`);
  check(profile?.loyalty_member !== true, "Sign-up cannot request loyalty membership", `member=${profile?.loyalty_member}`);
  check((profile?.full_name ?? "").length <= LIMITS.name, `Sign-up name is cut to ${LIMITS.name} characters`, `stored ${profile?.full_name?.length ?? 0} chars`);

  const short = await anon.auth.signUp({ email: `attack-shortpw-${RUN}@example.com`, password: "Ab!123", options: TEST_CAPTCHA });
  if (short.data?.user) created.users.push(short.data.user.id);
  check(!!short.error, `Sign-up rejects passwords under ${LIMITS.passwordMin} characters (even via the API)`, short.error?.message.slice(0, 60) ?? "accepted");

  // The special-character rule lives in the site's forms (Supabase has no
  // "symbol only" setting), so the raw API accepting it is expected.
  const plain = await anon.auth.signUp({ email: `attack-plainpw-${RUN}@example.com`, password: "abcdefgh12", options: TEST_CAPTCHA });
  if (plain.data?.user) created.users.push(plain.data.user.id);
  record("INFO", "API sign-up without a special character", plain.error ? "rejected" : "accepted; the rule is enforced in the sign-up and password forms");
}

async function signedInClient(attacker, victim, fx) {
  heading("Signed-in client (not a member)");
  const c = attacker.client;
  await readsAsOutsider("Client", c, attacker.id);
  const { data: open } = await c.from("appointment_slots").select("id").eq("id", fx.openSlot);
  check((open ?? []).length === 1, "Client: can see open slots (expected)", "control");

  const { data: taken, error: takenError } = await c.rpc("get_taken_slots");
  const leaked = (taken ?? []).filter((row) => "booked_by" in row || "notes" in row || "booked_name" in row);
  check(!takenError && leaked.length === 0, "Client: taken-slot list has times only (no names/notes)", takenError?.message ?? `${taken?.length ?? 0} rows`);

  // Privilege escalation on their own profile.
  await expectBlocked("Client: cannot make themselves owner", c.from("profiles").update({ role: "owner" }).eq("id", attacker.id).select());
  await expectBlocked("Client: cannot make themselves a loyalty member", c.from("profiles").update({ loyalty_member: true }).eq("id", attacker.id).select());
  await expectBlocked("Client: cannot edit their appointment counters", c.from("profiles").update({ appointments_completed: 99 }).eq("id", attacker.id).select());
  await c.auth.updateUser({ data: { role: "owner", loyalty_member: true } });
  const { data: afterMeta } = await admin.from("profiles").select("role, loyalty_member").eq("id", attacker.id).single();
  check(afterMeta?.role === "client" && afterMeta?.loyalty_member !== true, "Client: account metadata cannot change role or membership", `role=${afterMeta?.role}`);
  const nameOk = await blocked(c.from("profiles").update({ full_name: "Attack Renamed" }).eq("id", attacker.id).select());
  check(!nameOk.blocked, "Client: can still rename themselves (expected)", "control");
  const longName = await blocked(c.from("profiles").update({ full_name: "N".repeat(LIMITS.name + 1) }).eq("id", attacker.id).select());
  check(longName.blocked, `Client: profile name over ${LIMITS.name} characters is rejected`, longName.why);

  await rpcBlocked("Client: cannot book a members-only slot early", c, "book_appointment_slot", { p_slot_id: fx.membersOnlySlot, p_notes: null });
  await ownerContentWrites("Client", c, { ...fx, attackerId: attacker.id, victimId: victim.id });
  await ownerRpcs("Client", c, { ...fx, attackerId: attacker.id });

  // Abuse: oversized notes, then hoarding slots.
  const { error: hugeError } = await c.rpc("book_appointment_slot", { p_slot_id: fx.hoardSlots[0], p_notes: "x".repeat(LIMITS.notes + 1) });
  check(!!hugeError, `Client: booking notes over ${LIMITS.notes} characters are rejected`, hugeError?.message.slice(0, 60) ?? "accepted");
  const direct = await blocked(c.from("appointment_slots").update({ notes: "x".repeat(LIMITS.notes + 1) }).eq("id", fx.hoardSlots[0]).select());
  check(direct.blocked, "Client: cannot write long notes by editing a slot directly", direct.why);
  let booked = 0;
  let lastError = null;
  for (const slotId of fx.hoardSlots) {
    const { error } = await c.rpc("book_appointment_slot", { p_slot_id: slotId, p_notes: "x".repeat(LIMITS.notes) });
    if (error) lastError = error.message; else booked += 1;
  }
  check(booked === LIMITS.upcomingBookings, `Client: can hold at most ${LIMITS.upcomingBookings} upcoming appointments`, `booked ${booked} of ${fx.hoardSlots.length}; last error: ${lastError?.slice(0, 50) ?? "none"}`);
  const { error: cancelError } = await c.rpc("cancel_my_booking", { p_slot_id: fx.hoardSlots[0] });
  const { error: rebookError } = await c.rpc("book_appointment_slot", { p_slot_id: fx.hoardSlots[fx.hoardSlots.length - 1], p_notes: null });
  check(!cancelError && !rebookError, "Client: after cancelling one, they can book again (expected)", cancelError?.message ?? rebookError?.message ?? "control");
}

async function loyaltyMember(member, fx) {
  heading("Signed-in loyalty member");
  await readsAsOutsider("Member", member.client, member.id);
  const { error } = await member.client.rpc("book_appointment_slot", { p_slot_id: fx.memberControlSlot, p_notes: null });
  check(!error, "Member: can book a members-only slot (expected)", error?.message ?? "control");
  await rpcBlocked("Member: cannot change membership", member.client, "set_loyalty_member", { p_client_id: member.id, p_member: true });
}

/** Cookie session the way the browser holds it, for app-level requests. */
async function appCookie(email) {
  const jar = new Map();
  const sb = createServerClient(SUPABASE_URL, ANON_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const { error } = await sb.auth.signInWithPassword({ email, password: PASSWORD, options: TEST_CAPTCHA });
  if (error) throw error;
  return [...jar].map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join("; ");
}

async function appLayer(attacker, victim) {
  heading(`App routes (${APP_URL})`);
  try {
    await fetch(APP_URL, { redirect: "manual" });
  } catch {
    record("SKIP", "App-level checks", "dev server not running (npm run dev)");
    return;
  }
  const get = (p, cookie) => fetch(APP_URL + p, { redirect: "manual", headers: cookie ? { cookie } : {} });
  /** Redirected away: a 3xx, or Next's streamed redirect (pages with loading.tsx). */
  const redirectedAway = async (res) => (res.status >= 300 && res.status < 400) || (await res.clone().text()).includes("NEXT_REDIRECT");

  const noAuth = await get(CRON_PATH);
  check(noAuth.status === 401, "Scheduled job rejects requests without the secret", `status ${noAuth.status}`);
  const wrong = await fetch(APP_URL + CRON_PATH, { headers: { authorization: "Bearer wrong-secret" } });
  check(wrong.status === 401, "Scheduled job rejects a wrong secret", `status ${wrong.status}`);

  const cookie = await appCookie(attacker.email);
  for (const page of ["/clients", "/analytics", "/photos", "/settings", "/loyalty"]) {
    const res = await get(page, cookie);
    const body = await res.clone().text();
    check(await redirectedAway(res) && !body.includes(victim.email), `Client is turned away from ${page}`, `status ${res.status}`);
  }
  const connect = await get("/api/google/connect", cookie);
  const connectTo = connect.headers.get("location") ?? "";
  check(!connectTo.includes("accounts.google.com"), "Client cannot start Google Calendar connect", connectTo || `status ${connect.status}`);
  const callback = await get(`/api/google/callback?code=attack&state=${attacker.id}`, cookie);
  check((callback.headers.get("location") ?? "").includes("google=error"), "Client cannot complete Google Calendar connect", callback.headers.get("location") ?? `status ${callback.status}`);
  const redirect = await get("/auth/callback?next=//evil.example");
  const to = redirect.headers.get("location") ?? "";
  check(!to || new URL(to).hostname !== "evil.example", "Sign-in callback cannot redirect off-site", to);

  const home = await get("/");
  const missing = ["content-security-policy", "strict-transport-security", "x-frame-options", "referrer-policy", "permissions-policy", "x-content-type-options"]
    .filter((h) => !home.headers.get(h));
  gap(missing.length === 0, "Security headers are set", "headers", missing.length ? `missing: ${missing.join(", ")}` : "");
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

console.log(`Local attack suite — run ${RUN}\nSupabase ${SUPABASE_URL} · app ${APP_URL}`);
try {
  const attacker = await makeUser("client");
  const victim = await makeUser("victim");
  const member = await makeUser("member", { member: true });

  const { data: service } = await admin.from("service_items").select("id, price, category_id").limit(1).single();
  const { data: tempService } = await admin.from("service_items").insert({ category_id: service.category_id, name: `Attack temp ${RUN}`, price: "$0", sort_order: 999 }).select("id").single();
  created.serviceItems.push(tempService.id);
  const { data: tempScent } = await admin.from("cuticle_oil_scents").insert({ name: `Attack temp ${RUN}` }).select("id").single();
  created.scents.push(tempScent.id);
  const { data: photo } = await admin.from("portfolio_photos").select("file, title").limit(1).maybeSingle();
  const { data: configRows } = await admin.from("app_config").select("key, value").in("key", ["active_theme", "cuticle_oil_price", "cuticle_oil_order_url", "owner_email"]);
  const config = Object.fromEntries((configRows ?? []).map((r) => [r.key, r.value]));

  const fx = {
    service, tempServiceId: tempService.id, tempScentId: tempScent.id, photo, config,
    attackerId: attacker.id, victimId: victim.id,
    openSlot: await makeSlot(6),
    membersOnlySlot: await makeSlot(6.5, { members_only: true }),
    memberControlSlot: await makeSlot(7, { members_only: true }),
    victimSlot: await makeSlot(7.5, { status: "booked", booked_by: victim.id, notes: "victim private note" }),
    hoardSlots: [await makeSlot(8), await makeSlot(8.5), await makeSlot(9), await makeSlot(9.5), await makeSlot(10)],
  };

  await discovery();
  await anonymousVisitor(fx);
  await signupAttacks();
  await signedInClient(attacker, victim, fx);
  await loyaltyMember(member, fx);
  await appLayer(attacker, victim);
} catch (error) {
  fail("Suite crashed", error?.message ?? String(error));
} finally {
  await cleanup().catch((error) => console.error("Cleanup error:", error.message));
}

const count = (s) => results.filter((r) => r.status === s).length;
console.log(`\n${count("PASS")} passed · ${count("FAIL")} failed · ${count("GAP")} known gaps · ${count("SKIP")} skipped`);
if (count("GAP")) {
  console.log("Known gaps (scheduled fixes):");
  for (const r of results.filter((x) => x.status === "GAP")) console.log(`  - ${r.label}: ${r.detail}`);
}
process.exit(count("FAIL") ? 1 : 0);
