import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { getSiteUrl } from "@/lib/site-url";

/** Email link types this route accepts (sign-up confirmation and password reset). */
const ALLOWED_TYPES = new Set<EmailOtpType>(["signup", "email", "recovery"]);

/**
 * Landing route for the links in Supabase's auth emails (templates in
 * supabase/email-templates/). The link carries a one-time token hash that is
 * verified here, so it works in whatever browser opens it. The older
 * /auth/callback code exchange only worked in the browser that requested the
 * email, which broke owner-sent resets and confirmations opened on another
 * device (e.g. signed up in Instagram's browser, tapped the link in Mail).
 */
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const type = requestUrl.searchParams.get("type") as EmailOtpType | null;
  const next = requestUrl.searchParams.get("next") ?? "/book";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/book";
  const siteUrl = getSiteUrl();

  if (tokenHash && type && ALLOWED_TYPES.has(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });

    if (!error) {
      if (type === "recovery") {
        return NextResponse.redirect(`${siteUrl}/auth/update-password`);
      }
      const destination = safeNext.includes("?") ? `${safeNext}&welcome=1` : `${safeNext}?welcome=1`;
      return NextResponse.redirect(`${siteUrl}${destination}`);
    }
  }

  return NextResponse.redirect(`${siteUrl}/auth/login?error=auth`);
}
