"use client";

import { useEffect, useRef, useState } from "react";

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const LOAD_TIMEOUT_MS = 10_000;
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();

/**
 * Whether this deployment uses Cloudflare Turnstile. Without a site key the
 * auth forms work exactly as before (and Supabase CAPTCHA must stay off).
 */
export const TURNSTILE_ENABLED = !!SITE_KEY;

type TurnstileApi = {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<TurnstileApi> | null = null;

/** Loads Cloudflare's script once per page; rejects if it's blocked or too slow. */
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  scriptPromise ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    const timer = window.setTimeout(() => reject(new Error("timeout")), LOAD_TIMEOUT_MS);
    script.onload = () => {
      window.clearTimeout(timer);
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error("unavailable"));
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("blocked"));
    };
    document.head.appendChild(script);
  }).catch((error) => {
    // Let a later visit to the form try again.
    scriptPromise = null;
    throw error;
  });
  return scriptPromise;
}

type TurnstileFieldProps = {
  /** Changes after every submission. Tokens are single-use, so the check reruns. */
  resetSignal: unknown;
  /** Called with true once a token is ready (always true when Turnstile is off). */
  onReadyChange: (ready: boolean) => void;
};

/**
 * Cloudflare Turnstile for the sign-up, sign-in and password-reset forms.
 * Supabase verifies the token (Authentication → Attack Protection → CAPTCHA).
 * "interaction-only" keeps it invisible unless Cloudflare needs a click, and
 * the form posts the token as the hidden `captchaToken` field.
 */
export function TurnstileField({ resetSignal, onReadyChange }: TurnstileFieldProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const firstRender = useRef(true);
  const [token, setToken] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!SITE_KEY) return;
    let cancelled = false;
    loadTurnstile()
      .then((api) => {
        if (cancelled || !containerRef.current) return;
        widgetId.current = api.render(containerRef.current, {
          sitekey: SITE_KEY,
          appearance: "interaction-only",
          theme: "light",
          callback: (value: string) => {
            setToken(value);
            setFailed(false);
          },
          "expired-callback": () => setToken(""),
          "error-callback": () => {
            setToken("");
            setFailed(true);
          },
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, []);

  useEffect(() => {
    onReadyChange(!SITE_KEY || !!token);
  }, [token, onReadyChange]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (widgetId.current && window.turnstile) {
      window.turnstile.reset(widgetId.current);
      setToken("");
    }
  }, [resetSignal]);

  if (!SITE_KEY) return null;

  return (
    <div className="space-y-2">
      <input type="hidden" name="captchaToken" value={token} />
      <div ref={containerRef} className="flex justify-center empty:hidden" />
      {failed ? (
        <p className="rounded-xl border border-accent/40 bg-secondary/60 px-3 py-2 text-sm leading-relaxed text-primary" role="alert">
          We couldn&apos;t load the quick security check. If you use an ad blocker or a
          privacy extension, pause it for this site (or try another browser), then
          refresh the page.
        </p>
      ) : (
        !token && (
          <p className="text-muted-foreground text-center text-xs" aria-live="polite">
            Running a quick security check…
          </p>
        )
      )}
    </div>
  );
}
