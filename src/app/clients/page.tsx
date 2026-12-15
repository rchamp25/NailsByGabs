import { ClientsList } from "@/components/clients/clients-list";
import { Band, SectionIntro } from "@/components/site/band";
import { SiteHeader } from "@/components/site-header";
import { requireOwner } from "@/lib/auth";
import { listOwnerClients } from "@/lib/clients";

import "@/styles/owner.css";

export default async function ClientsPage() {
  await requireOwner();

  const { clients, error } = await listOwnerClients();

  return (
    <>
      <SiteHeader title="Clients" />

      <Band tone="dark" className="own-head-band own-head-title">
        <SectionIntro
          as="h1"
          size="md"
          kicker="Accounts"
          title={
            <>
              Client <em>accounts.</em>
            </>
          }
          lead="Verify emails, send login help, and manage loyalty membership."
        />
      </Band>

      <Band tone="light" className="own-body-band">
        {error ? (
          <p className="text-destructive rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
            {error}
          </p>
        ) : (
          <ClientsList clients={clients} />
        )}
      </Band>
    </>
  );
}
