import type { Metadata, Viewport } from "next";
import { Instrument_Sans } from "next/font/google";
import { Suspense } from "react";
import PostHogProvider from "../components/PostHogProvider";
import "./globals.css";
import { SuiteNav } from "@/components/SuiteNav";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "job-search-app",
  description:
    "Dual-scored weekly job shortlist: role fit + company legitimacy, with persistent pipeline & history.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f4f4f4",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={instrumentSans.variable}>
      <body><Suspense fallback={null}><PostHogProvider>
        <SuiteNav active="jobs" />
        {children}
      </PostHogProvider></Suspense></body>
    </html>
  );
}
