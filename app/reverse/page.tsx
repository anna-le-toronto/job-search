import { ReversePanel } from "@/components/reverse/ReversePanel";

export const metadata = {
  title: "Reverse — job-search-app",
  description: "Drop a job posting URL and find similar companies and open roles.",
};

export default function ReversePage() {
  return (
    <main className="max-w-[1040px] mx-auto px-4 md:px-5 py-7 md:py-8 pb-20">
      <ReversePanel />
    </main>
  );
}
