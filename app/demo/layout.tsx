import { DemoProvider } from "@/components/demo/demo-provider";

/**
 * Public demo: the real screens on a sample family's data. Everything below
 * runs in the visitor's browser; there is no Supabase, server action or API
 * call anywhere under /demo (and proxy.ts skips the session check for it).
 * The provider sits above the tabs and Settings, so the data lives across both.
 */
export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return <DemoProvider now={new Date().toISOString()}>{children}</DemoProvider>;
}
