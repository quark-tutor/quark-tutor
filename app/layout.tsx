import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Quark Tutor — Kernel & Voice Sandbox Spike",
  description: "Trusted Kernel, null-origin Cartridge sandbox, Hawaiian IPA Read-Along, and On-Device WebGPU STT benchmark.",
  appleWebApp: {
    capable: true,
    title: "Quark Tutor",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#f4f0e6", color: "#1c221e" }}>{children}</body>
    </html>
  );
}
