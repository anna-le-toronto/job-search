import { TriggersPanel } from "@/components/triggers/TriggersPanel";

export const metadata = {
  title: "Triggers — job-search-app",
  description: "KPI-triggered email alerts that fire when your search needs attention.",
};

export default function TriggersPage() {
  return (
    <main className="max-w-[1040px] mx-auto px-4 md:px-5 py-7 md:py-8 pb-20">
      <TriggersPanel />
    </main>
  );
}
