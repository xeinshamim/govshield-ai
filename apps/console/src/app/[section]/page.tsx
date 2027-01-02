import { notFound } from "next/navigation";
import { ConsoleApp } from "@/components/ConsoleApp";
import type { ConsoleSection } from "@/context/ConsoleSessionContext";

const VALID_SECTIONS: ReadonlySet<ConsoleSection> = new Set<ConsoleSection>([
  "alerts",
  "approvals",
  "rules",
  "audit",
  "pilots",
  "compliance",
  "agency",
  "admin",
  "session",
]);

export default async function ConsoleSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!VALID_SECTIONS.has(section as ConsoleSection)) {
    notFound();
  }
  return <ConsoleApp initialSection={section as ConsoleSection} explicitSection />;
}
