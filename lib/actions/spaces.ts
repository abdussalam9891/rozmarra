"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { PostgrestError } from "@supabase/supabase-js";
import { z } from "zod";
import { errText, type Dict } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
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

function field(formData: FormData, name: string): string {
  const v = formData.get(name);
  return typeof v === "string" ? v : "";
}

/** Turns errors raised by the space RPCs into the user's language. */
function rpcError(t: Dict, error: PostgrestError): string {
  const msg = error.message ?? "";
  if (msg.includes("Too many wrong codes")) return t.err.tooManyWrongCodes;
  if (msg.includes("space is full")) return t.err.spaceFull;
  if (msg.includes("at most 5 spaces")) return t.err.maxSpaces;
  if (msg.includes("Login required")) return t.err.loginAgain;
  return t.err.generic;
}

async function setCurrentSpace(spaceId: string) {
  (await cookies()).set(CURRENT_SPACE_COOKIE, spaceId, currentSpaceCookieOptions);
}

export async function createSpaceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const t = await getT();
  const name = spaceNameSchema.safeParse(field(formData, "name"));
  if (!name.success) return { error: errText(t, name.error.issues[0].message) };
  const displayName = optionalDisplayNameSchema.safeParse(field(formData, "display_name"));
  if (!displayName.success) return { error: errText(t, displayName.error.issues[0].message) };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_space", {
    p_name: name.data,
    p_display_name: displayName.data,
  });
  if (error) return { error: rpcError(t, error) };
  if (!data?.id) return { error: t.err.generic };

  await setCurrentSpace(data.id);
  revalidatePath("/", "layout");
  redirect("/add");
}

export async function joinSpaceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const t = await getT();
  const code = inviteCodeSchema.safeParse(field(formData, "code"));
  if (!code.success) return { error: errText(t, code.error.issues[0].message) };
  const displayName = optionalDisplayNameSchema.safeParse(field(formData, "display_name"));
  if (!displayName.success) return { error: errText(t, displayName.error.issues[0].message) };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("join_space", {
    p_code: code.data,
    p_display_name: displayName.data,
  });
  if (error) return { error: rpcError(t, error) };
  // A wrong code returns NULL (so the attempt is counted for rate limiting).
  if (!data?.id) return { error: t.err.codeNotFound };

  await setCurrentSpace(data.id);
  revalidatePath("/", "layout");
  redirect("/add");
}

export async function renameSpaceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const t = await getT();
  const spaceId = spaceIdSchema.safeParse(field(formData, "space_id"));
  if (!spaceId.success) return { error: t.err.generic };
  const name = spaceNameSchema.safeParse(field(formData, "name"));
  if (!name.success) return { error: errText(t, name.error.issues[0].message) };

  const supabase = await createClient();
  // RLS only lets owners rename; zero rows back means "not allowed".
  const { data, error } = await supabase
    .from("spaces")
    .update({ name: name.data })
    .eq("id", spaceId.data)
    .select("id");
  if (error) return { error: t.err.generic };
  if (!data?.length) return { error: t.err.onlyOwnerRename };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateDisplayNameAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const t = await getT();
  const spaceId = spaceIdSchema.safeParse(field(formData, "space_id"));
  if (!spaceId.success) return { error: t.err.generic };
  const name = displayNameSchema.safeParse(field(formData, "display_name"));
  if (!name.success) return { error: errText(t, name.error.issues[0].message) };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { error: t.err.loginAgain };

  // RLS also restricts this to the caller's own membership row.
  const { data, error } = await supabase
    .from("space_members")
    .update({ display_name: name.data })
    .eq("space_id", spaceId.data)
    .eq("user_id", userId)
    .select("user_id");
  if (error || !data?.length) return { error: t.err.generic };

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

/**
 * Permanently deletes the caller's own account (rules in the delete_my_account migration).
 * Doesn't end the session itself: the client clears this phone's data, then signs out.
 */
export async function deleteAccountAction(): Promise<ActionState> {
  const t = await getT();
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { error: rpcError(t, error) };
  return { ok: true };
}

/**
 * `pushEndpoint`: this phone's reminder subscription (already unsubscribed in
 * the browser). Its row is deleted while still logged in (RLS: own rows), so the
 * person who left stops getting reminders here.
 */
export async function signOutAction(pushEndpoint?: string | null): Promise<void> {
  const supabase = await createClient();
  const endpoint = z.url().max(1000).safeParse(pushEndpoint);
  if (endpoint.success) {
    await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint.data);
  }
  await supabase.auth.signOut();
  (await cookies()).delete(CURRENT_SPACE_COOKIE);
  revalidatePath("/", "layout");
  redirect("/login");
}

// ---------------------------------------------------------------------------
// Access management and account deletion (owner/self checks live in the RPCs).
// ---------------------------------------------------------------------------

export type SimpleResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

function accessError(t: Dict, error: PostgrestError): string {
  if (error.code === "42501") {
    return error.message.includes("Login required") ? t.err.loginAgain : t.err.onlyOwnerAction;
  }
  return t.err.generic;
}

/** Owner removes someone from the space. Their bills stay in the history. */
export async function removeMemberAction(spaceId: string, userId: string): Promise<SimpleResult> {
  const t = await getT();
  const s = spaceIdSchema.safeParse(spaceId);
  const u = spaceIdSchema.safeParse(userId);
  if (!s.success || !u.success) return { ok: false, error: t.err.generic };

  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_member", { p_space_id: s.data, p_user_id: u.data });
  if (error) return { ok: false, error: accessError(t, error) };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

/** Owner makes a new invite code; the old one stops working at once. */
export async function rotateInviteCodeAction(spaceId: string): Promise<SimpleResult<string>> {
  const t = await getT();
  const s = spaceIdSchema.safeParse(spaceId);
  if (!s.success) return { ok: false, error: t.err.generic };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("rotate_invite_code", { p_space_id: s.data });
  if (error || typeof data !== "string") {
    return { ok: false, error: error ? accessError(t, error) : t.err.generic };
  }
  revalidatePath("/", "layout");
  return { ok: true, data };
}

/** Leave the space (an owner hands over; the last member deletes it). */
export async function leaveSpaceAction(spaceId: string): Promise<SimpleResult> {
  const t = await getT();
  const s = spaceIdSchema.safeParse(spaceId);
  if (!s.success) return { ok: false, error: t.err.generic };

  const supabase = await createClient();
  const { error } = await supabase.rpc("leave_space", { p_space_id: s.data });
  if (error) return { ok: false, error: accessError(t, error) };

  (await cookies()).delete(CURRENT_SPACE_COOKIE);
  revalidatePath("/", "layout");
  redirect("/add"); // the layout sends them to /welcome if no space is left
}

/** Best-effort error report from the app; never throws. */
export async function logAppErrorAction(where: string, message: string): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase.rpc("log_app_error", {
      p_where: String(where).slice(0, 80),
      p_message: String(message).slice(0, 500),
    });
  } catch {
    // Reporting must never break the app.
  }
}
