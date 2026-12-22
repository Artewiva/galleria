import DatabaseSetupNotice from "@/components/DatabaseSetupNotice";
import GalleryLockScreen from "@/components/GalleryLockScreen";
import SlideshowPlayer from "@/components/SlideshowPlayer";
import { isDatabaseConfigured } from "@/db";
import { deploymentInfo } from "@/lib/diagnostics";
import { getGalleryAccessRow, getGalleryDetail } from "@/lib/galleries";
import { hasGalleryAccessFromCookies } from "@/lib/galleryAuth";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function SlideshowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId < 1) notFound();

  if (!isDatabaseConfigured()) {
    return (
      <main className="min-h-[70vh] px-6 py-12">
        <DatabaseSetupNotice info={deploymentInfo()} />
      </main>
    );
  }

  let access: Awaited<ReturnType<typeof getGalleryAccessRow>>;
  try {
    access = await getGalleryAccessRow(numId);
  } catch {
    return (
      <main className="min-h-[70vh] px-6 py-12">
        <DatabaseSetupNotice variant="unreachable" info={deploymentInfo()} />
      </main>
    );
  }
  if (!access) notFound();

  const cookieStore = await cookies();
  if (!hasGalleryAccessFromCookies(cookieStore, access.id, access.passwordHash)) {
    return (
      <GalleryLockScreen
        galleryId={access.id}
        title={access.title}
        photoCount={access.photoCount}
        variant="dark"
      />
    );
  }

  let gallery: Awaited<ReturnType<typeof getGalleryDetail>>;
  try {
    gallery = await getGalleryDetail(numId);
  } catch {
    return (
      <main className="min-h-[70vh] px-6 py-12">
        <DatabaseSetupNotice variant="unreachable" info={deploymentInfo()} />
      </main>
    );
  }
  if (!gallery) notFound();

  return <SlideshowPlayer gallery={gallery} />;
}
