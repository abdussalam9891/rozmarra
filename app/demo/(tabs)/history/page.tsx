import type { Metadata } from "next";
import { DemoHistory } from "@/components/demo/demo-screens";

export const metadata: Metadata = { title: "Demo · History · Rozmarra" };

export default function DemoHistoryPage() {
  return <DemoHistory />;
}
