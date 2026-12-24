import { notFound } from "next/navigation";
import { getPageYears } from "@/lib/page-heads";

// Checked here, above the loading placeholder, so a missing page answers 404 (see lib/page-heads.ts)
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ year: string }> }) {
  const { year } = await params;
  if (!(/^\d{4}$/.test(year) && (await getPageYears()).includes(Number(year)))) notFound();
  return children;
}
