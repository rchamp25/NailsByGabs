import Link from "next/link";

import { signOut } from "@/app/auth/actions";
import { getSessionProfile } from "@/lib/auth";

export async function SiteHeader({
  title,
  actions,
  showSignIn = true,
}: {
  title: string;
  /** Extra controls shown at the right of the header on all screen sizes. */
  actions?: React.ReactNode;
  /**
   * The signed-out "Sign in" link. Auth pages turn it off: their title already
   * says where you are, and their forms link to sign in themselves.
   */
  showSignIn?: boolean;
}) {
  const { profile } = await getSessionProfile();

  // Mobile only: on desktop the pinned DesktopNav (in the root layout) shows
  // the current page, so the title is kept for screen readers only.
  return (
    <>
    <h1 className="sr-only hidden md:block">{title}</h1>
    <header className="border-border/60 flex h-14 shrink-0 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-sm transition-[background-color,box-shadow] duration-350 ease-emphasis site-header-shadow md:hidden">
      <h1 className="seasonal-title font-serif min-w-0 flex-1 truncate text-xl text-foreground">
        {title}
      </h1>
      {actions}
      <div className="flex shrink-0 items-center gap-2">
        {!profile ? (
          showSignIn && (
            <Link
              href="/auth/login"
              className="-mr-3 inline-flex min-h-11 items-center justify-center rounded-md px-3 text-sm font-medium text-primary transition-colors hover:text-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-hidden"
            >
              Sign in
            </Link>
          )
        ) : (
          <form action={signOut}>
            <button
              type="submit"
              className="text-muted-foreground -mr-3 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-md px-3 text-xs font-medium transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-hidden"
            >
              Sign out
            </button>
          </form>
        )}
      </div>
    </header>
    </>
  );
}
