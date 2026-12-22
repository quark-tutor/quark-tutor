import type { Metadata, Viewport } from "next";
import { SITE_URL } from "./site-url";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Quark Tutor — Open, Zero-Profit Tutoring Built for Parents",
    template: "%s — Quark Tutor",
  },
  description:
    "An open, zero-profit tutoring platform that works for parents: a small Trusted Kernel, hermetically sandboxed Educational Cartridges, and a shared Open Curriculum Commons.",
  openGraph: {
    siteName: "Quark Tutor",
    type: "website",
  },
  appleWebApp: {
    capable: true,
    title: "Quark Tutor",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#ffffff", color: "#202122", WebkitFontSmoothing: "antialiased" }}>
        {children}
      </body>
    </html>
  );
}
