import type { Metadata } from "next";
import { LibraryView } from "@/components/library/library-view";
import { serverDb } from "@/lib/db/server";
import { currentReader } from "@/lib/db/server";
import { listDocuments } from "@/lib/library/queries";

export const metadata: Metadata = { title: "Library" };

export default async function LibraryPage() {
  const [reader, documents] = await Promise.all([currentReader(), serverDb().then(listDocuments)]);
  return <LibraryView ownerId={reader!.id} documents={documents} />;
}
