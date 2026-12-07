import type { Metadata } from "next";
import { KernelShell } from "../kernel-shell";

export const metadata: Metadata = {
  title: "Wonder Wall Preview",
  description:
    "Interactive preview of Quark Tutor's distraction-free Wonder Wall and hermetically sandboxed Educational Cartridges.",
};

export default function WallPage() {
  return <KernelShell />;
}
