import type { Metadata } from "next";
import { DemoEdit } from "@/components/demo/demo-screens";

export const metadata: Metadata = { title: "Demo · Edit · Rozmarra" };

export default function DemoEditPage() {
  return <DemoEdit />;
}
