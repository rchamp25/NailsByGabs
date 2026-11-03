"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { signIn, signUp, type AuthActionState } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { TURNSTILE_ENABLED, TurnstileField } from "@/components/auth/turnstile-field";
import { FULL_NAME_MAX, PASSWORD_MIN_LENGTH, PASSWORD_RULE_TEXT } from "@/lib/security-limits";

type AuthFormProps = {
  mode: "login" | "signup";
};

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [captchaReady, setCaptchaReady] = useState(!TURNSTILE_ENABLED);
  const [state, formAction, pending] = useActionState<
    AuthActionState | null,
    FormData
  >(async (prevState, formData) => {
    const result =
      mode === "login"
        ? await signIn(prevState, formData)
        : await signUp(prevState, formData);
    // React clears uncontrolled fields after every submission, so on an error
    // (e.g. a password that misses the rule) refill the name and email.
    if (!result.error) return result;
    return {
      ...result,
      fields: {
        fullName: String(formData.get("fullName") ?? ""),
        email: String(formData.get("email") ?? ""),
      },
    };
  }, null);

  useEffect(() => {
    if (state?.success && !state.message) {
      router.push("/book");
      router.refresh();
    }
  }, [state, router]);

  return (
    <Card className="border-accent/30 mx-auto w-full max-w-md shadow-sm">
      <CardHeader>
        <CardTitle className="text-primary">
          {mode === "login" ? "Welcome back" : "Create an account"}
        </CardTitle>
        <CardDescription>
          {mode === "login"
            ? "Sign in to view the calendar and book appointments."
            : "Anyone can register to reserve open time slots."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-4">
          {mode === "signup" && (
            <div className="space-y-2">
              <Label htmlFor="fullName">Full name</Label>
              <Input
                id="fullName"
                name="fullName"
                placeholder="Maddy Brown"
                defaultValue={state?.fields?.fullName}
                required
                maxLength={FULL_NAME_MAX}
                autoComplete="name"
                className="min-h-11"
              />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              defaultValue={state?.fields?.email}
              required
              autoComplete="email"
              className="min-h-11"
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="password">Password</Label>
              {mode === "login" && (
                <Link
                  href="/auth/forgot-password"
                  className="text-xs text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              )}
            </div>
            <Input
              id="password"
              name="password"
              type="password"
              required
              // New passwords only: sign-in accepts existing shorter passwords.
              minLength={mode === "signup" ? PASSWORD_MIN_LENGTH : undefined}
              className="min-h-11"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
            />
            {mode === "signup" && (
              <p className="text-muted-foreground text-xs">{PASSWORD_RULE_TEXT}</p>
            )}
          </div>
          <TurnstileField resetSignal={state} onReadyChange={setCaptchaReady} />
          {state?.error && (
            <p className="text-sm text-primary" role="alert">
              {state.error}
            </p>
          )}
          {state?.message && (
            <p className="text-sm text-primary" role="status">
              {state.message}
            </p>
          )}
          <Button type="submit" disabled={pending || !captchaReady} className="w-full">
            {pending
              ? "Please wait…"
              : mode === "login"
                ? "Sign in"
                : "Sign up"}
          </Button>
        </form>
        <p className="text-muted-foreground mt-4 text-center text-sm">
          {mode === "login" ? (
            <>
              No account?{" "}
              <Link href="/auth/signup" className="text-primary hover:underline">
                Sign up
              </Link>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <Link href="/auth/login" className="text-primary hover:underline">
                Sign in
              </Link>
            </>
          )}
        </p>
      </CardContent>
    </Card>
  );
}
