import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/hind-siliguri/500.css";
import "@fontsource/hind-siliguri/600.css";
import "@fontsource/hind-siliguri/700.css";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "./globals.css";

export const dynamic = "force-dynamic";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#080C14" },
    { media: "(prefers-color-scheme: light)", color: "#F8FAFC" },
  ],
};

export const metadata: Metadata = {
  title: "GovShield AI — Enterprise Security Console",
  description:
    "Authenticated sovereign SOC operations console for bilingual alert triage, Sigma rule inspection, and WORM audit chain verification.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const reqHeaders = await headers();
  const nonce = reqHeaders.get("x-nonce") || undefined;

  return (
    <html lang="bn" className="dark" suppressHydrationWarning>
      <head>
        <script nonce={nonce} src="/theme-init.js" />
      </head>
      <body className="min-h-dvh bg-[var(--background)] text-[var(--text-primary)] antialiased selection:bg-emerald-500/25 selection:text-[var(--text-primary)]">
        {children}
      </body>
    </html>
  );
}
