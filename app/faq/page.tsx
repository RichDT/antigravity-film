import { permanentRedirect } from "next/navigation";

// The FAQ now lives on the About page (components/about/FAQ.tsx). To restore a separate page, render
// <FAQ /> here instead of redirecting, and add "/faq" back to the header nav and the sitemap.
export default function FAQPage() {
  permanentRedirect("/about#faq");
}
