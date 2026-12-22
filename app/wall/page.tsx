import type { Metadata } from "next";
import { KernelShell } from "../kernel-shell";

export const metadata: Metadata = {
  title: "Wonder Wall Preview",
  description:
    "Interactive preview of Quark Tutor's distraction-free Wonder Wall and hermetically sandboxed Educational Cartridges.",
  alternates: { canonical: "/wall" },
};

export default function WallPage() {
  return (
    <div style={{ minHeight: "100vh", background: "#f4f0e6", color: "#1c221e" }}>
      <KernelShell />
    </div>
  );
}
