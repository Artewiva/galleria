import DatabaseSetupNotice from "@/components/DatabaseSetupNotice";
import GalleryView from "@/components/GalleryView";
import { isDatabaseConfigured } from "@/db";
import { getGalleryDetail } from "@/lib/galleries";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function GalleryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId < 1) notFound();

  if (!isDatabaseConfigured()) {
    return (
      <main className="min-h-[70vh] px-6 py-12">
        <DatabaseSetupNotice />
      </main>
    );
  }

  let gallery: Awaited<ReturnType<typeof getGalleryDetail>>;
  try {
    gallery = await getGalleryDetail(numId);
  } catch {
    return (
      <main className="min-h-[70vh] px-6 py-12">
        <DatabaseSetupNotice variant="unreachable" />
      </main>
    );
  }
  if (!gallery) notFound();

  return <GalleryView gallery={gallery} />;
}
