"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfigError, getSupabaseEnv } from "@/lib/supabase/env";
import { FULL_NAME_MAX, passwordPolicyError } from "@/lib/security-limits";
import { getAuthCallbackUrl, getPasswordResetCallbackUrl } from "@/lib/site-url";

export type AuthActionState = {
  error?: string;
  success?: boolean;
  message?: string;
  /** What the person typed (never the password), refilled after an error. */
  fields?: { fullName?: string; email?: string };
};

/** Turnstile token posted by TurnstileField (absent when Turnstile is off). */
function captchaTokenFrom(formData: FormData): string | undefined {
  return String(formData.get("captchaToken") ?? "").trim() || undefined;
}

/** Supabase's CAPTCHA errors are technical; explain them in plain words. */
function authErrorMessage(message: string): string {
  if (/captcha/i.test(message)) {
    return "The security check didn't go through. Wait for it to finish (or refresh the page) and try again.";
  }
  return message;
}

export async function signUp(
  _prevState: AuthActionState | null,
  formData: FormData
): Promise<AuthActionState> {
  if (!getSupabaseEnv()) {
    return { error: getSupabaseConfigError() };
  }

  let signedIn = false;

  try {
    const supabase = await createClient();

    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const fullName = String(formData.get("fullName") ?? "").trim();

    if (!email || !password || !fullName) {
      return { error: "Please fill in all fields." };
    }
    if (fullName.length > FULL_NAME_MAX) {
      return { error: `Please keep your name to ${FULL_NAME_MAX} characters or fewer.` };
    }
    const passwordError = passwordPolicyError(password);
    if (passwordError) {
      return { error: passwordError };
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: getAuthCallbackUrl(),
        captchaToken: captchaTokenFrom(formData),
      },
    });

    if (error) {
      return { error: authErrorMessage(error.message) };
    }

    revalidatePath("/", "layout");
    signedIn = !!data.session;
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Something went wrong. Try again.",
    };
  }

  // redirect() throws NEXT_REDIRECT, so it must run outside the try/catch.
  // A session exists only when email confirmation is disabled (e.g. local Supabase).
  if (signedIn) {
    redirect("/book");
  }

  return {
    success: true,
    message:
      "Account created! Check your email, click the verification link to confirm your account, then sign in to book.",
  };
}

export async function signIn(
  _prevState: AuthActionState | null,
  formData: FormData
): Promise<AuthActionState> {
  if (!getSupabaseEnv()) {
    return { error: getSupabaseConfigError() };
  }

  try {
    const supabase = await createClient();

    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    if (!email || !password) {
      return { error: "Please enter email and password." };
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
      options: { captchaToken: captchaTokenFrom(formData) },
    });

    if (error) {
      return { error: authErrorMessage(error.message) };
    }

    revalidatePath("/", "layout");
    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Something went wrong. Try again.",
    };
  }
}

export async function requestPasswordReset(
  _prevState: AuthActionState | null,
  formData: FormData
): Promise<AuthActionState> {
  if (!getSupabaseEnv()) {
    return { error: getSupabaseConfigError() };
  }

  try {
    const email = String(formData.get("email") ?? "").trim();
    if (!email) {
      return { error: "Please enter your email address." };
    }

    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: getPasswordResetCallbackUrl(),
      captchaToken: captchaTokenFrom(formData),
    });

    if (error) {
      return { error: authErrorMessage(error.message) };
    }

    return {
      success: true,
      message:
        "If an account exists for that email, we sent a link to reset your password. Check your inbox and spam folder.",
    };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Something went wrong. Try again.",
    };
  }
}

export async function updatePassword(
  _prevState: AuthActionState | null,
  formData: FormData
): Promise<AuthActionState> {
  if (!getSupabaseEnv()) {
    return { error: getSupabaseConfigError() };
  }

  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!password || !confirmPassword) {
    return { error: "Please fill in both password fields." };
  }
  const passwordError = passwordPolicyError(password);
  if (passwordError) {
    return { error: passwordError };
  }
  if (password !== confirmPassword) {
    return { error: "Passwords do not match." };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        error:
          "This reset link expired or was already used. Request a new link below.",
      };
    }

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      return { error: error.message };
    }
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Something went wrong. Try again.",
    };
  }

  revalidatePath("/", "layout");
  redirect("/auth/login?reset=success");
}

export async function signOut() {
  if (!getSupabaseEnv()) {
    redirect("/");
  }

  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
