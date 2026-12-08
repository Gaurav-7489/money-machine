import { redirect } from "next/navigation";

/** Folders now open as a tab of the Messages page; old folder links land there. */
export default async function FolderPage({ params }: { params: Promise<{ folder: string }> }) {
  const { folder } = await params;
  redirect(`/inbox?f=${encodeURIComponent(folder)}`);
}
