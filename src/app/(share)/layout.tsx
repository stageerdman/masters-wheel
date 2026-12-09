import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "../globals.css";

// The public shared page's own root: no Spaces, header, assistant or any
// Tauri call. Served by the Worker at mw.erdman.xyz/page/<id>.
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Shared review",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function ShareLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={geistSans.variable}>
      <body>{children}</body>
    </html>
  );
}
