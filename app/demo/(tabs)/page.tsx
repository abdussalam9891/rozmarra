import type { Metadata } from "next";
import { DemoAdd } from "@/components/demo/demo-screens";

export const metadata: Metadata = { title: "Demo · Rozmarra" };

export default function DemoAddPage() {
  return <DemoAdd />;
}
