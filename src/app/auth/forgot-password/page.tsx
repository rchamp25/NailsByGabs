import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { AuthPageShell } from "@/components/auth/auth-page-shell";

export default function ForgotPasswordPage() {
  return (
    <AuthPageShell
      title="Reset password"
      heading={
        <>
          Forgot your <em>password</em>?
        </>
      }
      lead="We'll email you a link to choose a new one."
    >
      <ForgotPasswordForm />
    </AuthPageShell>
  );
}
