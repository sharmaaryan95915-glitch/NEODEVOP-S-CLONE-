import type { Metadata, Viewport } from "next";
import { Figtree, Sora } from "next/font/google";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });
const sora = Sora({ subsets: ["latin"], variable: "--font-sora", weight: ["500", "600", "700"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Pay&Serve LDP CRM", template: "%s | Pay&Serve LDP CRM" },
  description: "Partner acquisition CRM for the Pay&Serve LDP team.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0a1f44",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${figtree.variable} ${sora.variable}`}>
      <body>{children}</body>
    </html>
  );
}
