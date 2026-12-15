import Link from "next/link";

import { Button } from "@/components/ui/button";

export function BookingGate() {
  return (
    <div className="flex flex-wrap justify-center gap-3 md:justify-start">
      <Button asChild size="lg" className="min-h-12 rounded-full px-7">
        <Link href="/auth/login">Sign in</Link>
      </Button>
      <Button asChild size="lg" variant="outline" className="min-h-12 rounded-full px-7">
        <Link href="/auth/signup">Create account</Link>
      </Button>
    </div>
  );
}
