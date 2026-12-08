"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { PostgrestError } from "@supabase/supabase-js";
import { CURRENT_SPACE_COOKIE, currentSpaceCookieOptions } from "@/lib/spaces";
import { createClient } from "@/lib/supabase/server";
import {
  displayNameSchema,
  inviteCodeSchema,
  optionalDisplayNameSchema,
  spaceIdSchema,
  spaceNameSchema,
} from "@/lib/validation/spaces";

export type ActionState = { error?: string; ok?: boolean };

const GENERIC_ERROR = "Kuch gadbad ho gayi. Internet check karke dobara try karo.";

function field(formData: FormData, name: string): string {
  const v = formData.get(name);
  return typeof v === "string" ? v : "";
}

/** Turns errors raised by the space RPCs into Hinglish. */
function rpcError(error: PostgrestError): string {
  const msg = error.message ?? "";
  if (msg.includes("Too many wrong codes")) return "Bahut baar galat code daala. Ek ghante baad try karo.";
  if (msg.includes("space is full")) return "Is ghar mein 20 log ho chuke hain.";
  if (msg.includes("at most 5 spaces")) return "Aap 5 se zyada ghar nahi bana sakte.";
  if (msg.includes("Login required")) return "Dobara login karo.";
  return GENERIC_ERROR;
}

async function setCurrentSpace(spaceId: string) {
  (await cookies()).set(CURRENT_SPACE_COOKIE, spaceId, currentSpaceCookieOptions);
}

export async function createSpaceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const name = spaceNameSchema.safeParse(field(formData, "name"));
  if (!name.success) return { error: name.error.issues[0].message };
  const displayName = optionalDisplayNameSchema.safeParse(field(formData, "display_name"));
  if (!displayName.success) return { error: displayName.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_space", {
    p_name: name.data,
    p_display_name: displayName.data,
  });
  if (error) return { error: rpcError(error) };
  if (!data?.id) return { error: GENERIC_ERROR };

  await setCurrentSpace(data.id);
  revalidatePath("/", "layout");
  redirect("/add");
}

export async function joinSpaceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const code = inviteCodeSchema.safeParse(field(formData, "code"));
  if (!code.success) return { error: code.error.issues[0].message };
  const displayName = optionalDisplayNameSchema.safeParse(field(formData, "display_name"));
  if (!displayName.success) return { error: displayName.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("join_space", {
    p_code: code.data,
    p_display_name: displayName.data,
  });
  if (error) return { error: rpcError(error) };
  // A wrong code returns NULL (so the attempt is counted for rate limiting).
  if (!data?.id) return { error: "Yeh code nahi mila. Ghar wale se code dobara check karo." };

  await setCurrentSpace(data.id);
  revalidatePath("/", "layout");
  redirect("/add");
}

export async function renameSpaceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const spaceId = spaceIdSchema.safeParse(field(formData, "space_id"));
  if (!spaceId.success) return { error: GENERIC_ERROR };
  const name = spaceNameSchema.safeParse(field(formData, "name"));
  if (!name.success) return { error: name.error.issues[0].message };

  const supabase = await createClient();
  // RLS only lets owners rename; zero rows back means "not allowed".
  const { data, error } = await supabase
    .from("spaces")
    .update({ name: name.data })
    .eq("id", spaceId.data)
    .select("id");
  if (error) return { error: GENERIC_ERROR };
  if (!data?.length) return { error: "Sirf ghar ka owner naam badal sakta hai." };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateDisplayNameAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const spaceId = spaceIdSchema.safeParse(field(formData, "space_id"));
  if (!spaceId.success) return { error: GENERIC_ERROR };
  const name = displayNameSchema.safeParse(field(formData, "display_name"));
  if (!name.success) return { error: name.error.issues[0].message };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { error: "Dobara login karo." };

  // RLS also restricts this to the caller's own membership row.
  const { data, error } = await supabase
    .from("space_members")
    .update({ display_name: name.data })
    .eq("space_id", spaceId.data)
    .eq("user_id", userId)
    .select("user_id");
  if (error || !data?.length) return { error: GENERIC_ERROR };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function switchSpaceAction(formData: FormData): Promise<void> {
  const spaceId = spaceIdSchema.safeParse(field(formData, "space_id"));
  if (!spaceId.success) return;
  // Only a preference: the layout ignores it unless the user is a member.
  await setCurrentSpace(spaceId.data);
  revalidatePath("/", "layout");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(CURRENT_SPACE_COOKIE);
  revalidatePath("/", "layout");
  redirect("/login");
}
