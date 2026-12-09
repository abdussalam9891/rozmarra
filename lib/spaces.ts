import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

/** Cookie holding the space the user last picked. Only a preference: RLS decides access. */
export const CURRENT_SPACE_COOKIE = "rz_space";

export const currentSpaceCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
};

export type SessionUser = {
  id: string;
  email: string | null;
  /** Name from Google (full_name / name), if any. */
  fullName: string | null;
};

export type MySpace = {
  id: string;
  name: string;
  inviteCode: string;
  role: "owner" | "member";
  displayName: string;
};

export type SpaceMember = {
  userId: string;
  displayName: string;
  role: "owner" | "member";
};

/** The logged-in user, from the verified JWT. Null when signed out. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const name = [meta.full_name, meta.name].find(
    (v): v is string => typeof v === "string" && v.trim().length > 0,
  );

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    fullName: name?.trim() ?? null,
  };
});

/** Every space the user belongs to, oldest membership first. */
export const getMySpaces = cache(async (userId: string): Promise<MySpace[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("space_members")
    .select("role, display_name, joined_at, spaces!inner(id, name, invite_code)")
    .eq("user_id", userId)
    .order("joined_at", { ascending: true });

  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.spaces.id,
    name: row.spaces.name,
    inviteCode: row.spaces.invite_code,
    role: row.role === "owner" ? "owner" : "member",
    displayName: row.display_name,
  }));
});

/** The space chosen via cookie if the user is still a member of it, else their first space. */
export async function pickCurrentSpace(spaces: MySpace[]): Promise<MySpace | null> {
  if (spaces.length === 0) return null;
  const preferred = (await cookies()).get(CURRENT_SPACE_COOKIE)?.value;
  return spaces.find((s) => s.id === preferred) ?? spaces[0];
}

export const getSpaceMembers = cache(async (spaceId: string): Promise<SpaceMember[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("space_members")
    .select("user_id, display_name, role, joined_at")
    .eq("space_id", spaceId)
    .order("joined_at", { ascending: true });

  if (error) throw error;

  return (data ?? []).map((m) => ({
    userId: m.user_id,
    displayName: m.display_name,
    role: m.role === "owner" ? "owner" : "member",
  }));
});

/**
 * The signed-in user and the space they're working in, once per request.
 * `space` is null when the user has no space yet. Membership comes from the
 * database (RLS), never from anything the client sends.
 */
export const getCurrentContext = cache(async () => {
  const user = await getSessionUser();
  if (!user) return null;
  const spaces = await getMySpaces(user.id);
  const space = await pickCurrentSpace(spaces);
  return { user, spaces, space };
});
