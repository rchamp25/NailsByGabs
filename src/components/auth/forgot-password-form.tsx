"use client";

import { useActionState, useState } from "react";
import Link from "next/link";

import {
  requestPasswordReset,
  type AuthActionState,
} from "@/app/auth/actions";
import { TURNSTILE_ENABLED, TurnstileField } from "@/components/auth/turnstile-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ForgotPasswordForm() {
  const [captchaReady, setCaptchaReady] = useState(!TURNSTILE_ENABLED);
  const [state, formAction, pending] = useActionState<
    AuthActionState | null,
    FormData
  >(requestPasswordReset, null);

  return (
    <Card className="auth-card w-full py-7">
      <CardContent className="px-6 sm:px-7">
        <form action={formAction} className="flex flex-col gap-4">
          <div className="space-y-2">
            <Label htmlFor="email">Your sign-up email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              className="min-h-11"
            />
          </div>
          <TurnstileField resetSignal={state} onReadyChange={setCaptchaReady} />
          {state?.error && (
            <p className="text-sm text-primary" role="alert">
              {state.error}
            </p>
          )}
          {state?.message && (
            <p
              className="rounded-xl border border-accent/40 bg-secondary/60 px-3 py-3 text-sm leading-relaxed text-primary"
              role="status"
            >
              {state.message}
            </p>
          )}
          <Button
            type="submit"
            disabled={pending || !captchaReady}
            className="min-h-12 w-full rounded-full text-base"
          >
            {pending ? "Sending…" : "Send reset link"}
          </Button>
        </form>
        <p className="text-muted-foreground mt-3 text-center text-sm">
          Remember your password?{" "}
          <Link href="/auth/login" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
