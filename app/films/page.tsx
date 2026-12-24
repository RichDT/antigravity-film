import { redirect } from "next/navigation";

// The draft Films page became part of Search
export default function FilmsPage() {
  redirect("/search");
}
