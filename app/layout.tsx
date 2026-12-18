import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { Shell } from "@/components/layout/shell";
import { ToastProvider } from "@/components/ui/toaster";
import { getDb } from "@/lib/db/index";
import { countUsageToday, getSettings } from "@/lib/db/queries";
import { providerStatus } from "@/lib/mode";
import "./globals.css";

export const metadata: Metadata = {
  title: "First X",
  description: "Win the first conversation with thoughtful, evidence-backed outreach.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}>
      <body className="min-h-full">
        <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
          <Frame>{children}</Frame>
        </Suspense>
        <ToastProvider />
      </body>
    </html>
  );
}

async function Frame({ children }: { children: React.ReactNode }) {
  await connection();
  const db = getDb();
  return (
    <Shell settings={getSettings(db)} status={providerStatus()} usage={countUsageToday(db)}>
      {children}
    </Shell>
  );
}
