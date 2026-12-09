import { ImageResponse } from "next/og";

/**
 * Placeholder app icons, generated at build time (no image files to keep in sync).
 * Served under /icons/, which the auth proxy skips, so they load when signed out
 * (Android and iOS fetch them while installing).
 * Replace with real artwork later: drop PNGs into public/icons/ and delete this route.
 */
const GREEN = "#15803d";

const ICONS = {
  "icon-192.png": { size: 192, rounded: true },
  "icon-512.png": { size: 512, rounded: true },
  // Maskable: full-bleed background, mark inside the 80% safe zone.
  "maskable-512.png": { size: 512, rounded: false },
  // iOS rounds the corners itself.
  "apple-touch-icon.png": { size: 180, rounded: false },
} as const;

type IconName = keyof typeof ICONS;

export const dynamic = "force-static";

export function generateStaticParams() {
  return Object.keys(ICONS).map((name) => ({ name }));
}

export async function GET(_req: Request, { params }: RouteContext<"/icons/[name]">) {
  const { name } = await params;
  const icon = ICONS[name as IconName];
  if (!icon) return new Response("Not found", { status: 404 });

  const { size, rounded } = icon;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: GREEN,
          borderRadius: rounded ? size * 0.22 : 0,
          color: "white",
          fontSize: size * 0.55,
          fontWeight: 700,
          letterSpacing: -size * 0.02,
        }}
      >
        R
      </div>
    ),
    { width: size, height: size },
  );
}
