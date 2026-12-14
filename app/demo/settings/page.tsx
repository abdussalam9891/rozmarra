import type { Metadata } from "next";
import { DemoSettings } from "@/components/demo/demo-screens";

export const metadata: Metadata = { title: "Demo · Settings · Rozmarra" };

export default function DemoSettingsPage() {
  return <DemoSettings />;
}
