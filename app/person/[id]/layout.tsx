import { notFound } from "next/navigation";
import { getPersonHead } from "@/lib/page-heads";

// Checked here, above the loading placeholder, so a missing page answers 404 (see lib/page-heads.ts)
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await getPersonHead(id))) notFound();
  return children;
}
