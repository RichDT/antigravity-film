import { notFound } from "next/navigation";
import { getCategoryBySlug } from "@/lib/awards";

// Checked here, above the loading placeholder, so a missing page answers 404 (see lib/page-heads.ts)
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(await getCategoryBySlug(slug))) notFound();
  return children;
}
