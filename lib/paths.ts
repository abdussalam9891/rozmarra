/** Where the three tabs live: the real app, or the public demo (same screens, in-memory data). */
export type AppPaths = { add: string; history: string; insights: string };

export const APP_PATHS: AppPaths = { add: "/add", history: "/history", insights: "/insights" };
export const DEMO_PATHS: AppPaths = {
  add: "/demo",
  history: "/demo/history",
  insights: "/demo/insights",
};

/** Is this a page of the public demo? ("/demo", "/demo/history", but not "/demonstration") */
export function isDemoPath(pathname: string): boolean {
  return pathname === "/demo" || pathname.startsWith("/demo/");
}
