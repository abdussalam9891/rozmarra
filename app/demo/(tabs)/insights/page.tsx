import type { Metadata } from "next";
import { DemoInsights } from "@/components/demo/demo-screens";

export const metadata: Metadata = { title: "Demo · Insights · Rozmarra" };

export default function DemoInsightsPage() {
  return <DemoInsights />;
}
