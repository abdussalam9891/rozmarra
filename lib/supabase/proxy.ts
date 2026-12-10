import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/database.types";
import { getPublicEnv, hasSupabaseEnv } from "@/lib/env";
import { LANG_COOKIE } from "@/lib/prefs";

/** Paths reachable while signed out. */
function isPublicPath(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname === "/start" ||
    pathname === "/privacy" ||
    pathname.startsWith("/auth/")
  );
}

/**
 * First visit on this phone (no language chosen yet): a full page load goes to
 * /start to pick language and colour. Only real page loads, never server
 * actions, data fetches or the CSV download, so background work (offline
 * sync) is never redirected.
 */
function needsStart(request: NextRequest): boolean {
  if (request.cookies.has(LANG_COOKIE)) return false;
  if (request.method !== "GET") return false;
  if (request.headers.get("sec-fetch-mode") !== "navigate") return false;
  if (request.headers.has("rsc") || request.headers.has("next-action")) return false;
  const { pathname } = request.nextUrl;
  // /privacy opens directly: people (and Google's reviewers) follow a link to it.
  if (pathname === "/privacy") return false;
  return pathname !== "/start" && pathname !== "/export" && !pathname.startsWith("/auth/");
}

/**
 * Refreshes the Supabase auth session on every request so users
 * "log in once, stay logged in", and keeps signed-out users on /login.
 * (The "no space yet → /welcome" check needs a DB query, so it lives in
 * the (app) layout instead of here.)
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Allow the app to boot before Supabase is configured.
  if (!hasSupabaseEnv()) return response;

  const env = getPublicEnv();
  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // Prevent CDNs from caching responses that carry auth cookies.
          Object.entries(headers).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // Do not run code between createServerClient and getClaims():
  // getClaims() validates the JWT and triggers the refresh if needed.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  if (needsStart(request)) {
    const url = request.nextUrl.clone();
    url.pathname = "/start";
    url.search = "";
    if (pathname !== "/" && pathname !== "/login") url.searchParams.set("next", pathname + search);
    return redirectKeepingCookies(url, response);
  }

  if (!signedIn && !isPublicPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return redirectKeepingCookies(url, response);
  }

  if (signedIn && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return redirectKeepingCookies(url, response);
  }

  return response;
}

/** A redirect that carries over any refreshed auth cookies (and cache headers). */
function redirectKeepingCookies(url: URL, from: NextResponse): NextResponse {
  const redirect = NextResponse.redirect(url);
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  from.headers.forEach((value, key) => {
    if (key.toLowerCase() === "cache-control") redirect.headers.set(key, value);
  });
  return redirect;
}
