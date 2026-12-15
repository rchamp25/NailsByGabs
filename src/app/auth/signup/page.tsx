import { AuthForm } from "@/components/auth/auth-form";
import { AuthPageShell } from "@/components/auth/auth-page-shell";

export default function SignUpPage() {
  return (
    <AuthPageShell
      title="Sign up"
      heading={
        <>
          Create your <em>account</em>.
        </>
      }
      lead="It's free, and it's how you book."
    >
      <AuthForm mode="signup" />
    </AuthPageShell>
  );
}
