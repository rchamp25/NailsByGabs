import Image from "next/image";
import Link from "next/link";

import { SiteHeader } from "@/components/site-header";
import { getPortfolioView } from "@/lib/portfolio-photos";

import "@/styles/auth.css";

type AuthPageShellProps = {
  /** Mobile header title (and the desktop screen-reader h1). */
  title: string;
  /** Display headline; wrap one word in <em>. */
  heading: React.ReactNode;
  /** One short sentence under the headline. */
  lead?: string;
  children: React.ReactNode;
  banner?: React.ReactNode;
};

export async function AuthPageShell({ title, heading, lead, children, banner }: AuthPageShellProps) {
  const { featured } = await getPortfolioView();
  const photos = featured.slice(0, 3);

  return (
    <>
      <SiteHeader title={title} showSignIn={false} />
      <div className="auth-page-shell page-gradient flex min-h-[calc(100dvh-3.5rem)] flex-1 flex-col md:min-h-0">
        <section className="auth-band">
          <div className="band-inner auth-grid">
            <div className="auth-intro">
              <p className="kicker">NailsByGabs</p>
              <h2 className="display">{heading}</h2>
              {lead && <p className="lead">{lead}</p>}
              {photos.length > 0 && (
                <div className="auth-photos" aria-hidden>
                  {photos.map((photo) => (
                    <div key={photo.src} className="auth-photo" data-reveal="up">
                      <Image
                        src={photo.src}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 190px, 1px"
                        className="object-cover"
                        style={{ objectPosition: photo.focal }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="auth-form-col">
              {banner}
              {children}
              <Link href="/" className="auth-back">
                ← Back to site
              </Link>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
