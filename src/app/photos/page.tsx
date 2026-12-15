import { PhotoManager } from "@/components/photos/photo-manager";
import { Band, SectionIntro } from "@/components/site/band";
import { SiteHeader } from "@/components/site-header";
import { requireOwner } from "@/lib/auth";
import { getManagedPhotos } from "@/lib/portfolio-photos";

import "@/styles/owner.css";

export default async function PhotosPage() {
  await requireOwner();

  const { photos, tableReady } = await getManagedPhotos();

  return (
    <>
      <SiteHeader title="Photos" />

      <Band tone="dark" className="own-head-band own-head-title">
        <SectionIntro
          as="h1"
          size="md"
          kicker="Gallery"
          title={
            <>
              Portfolio <em>photos.</em>
            </>
          }
          lead="Check style tags, edit titles, choose which photos to feature on Home and Book, and reorder the gallery."
        />
      </Band>

      <Band tone="light" className="own-body-band">
        <PhotoManager photos={photos} tableReady={tableReady} />
      </Band>
    </>
  );
}
