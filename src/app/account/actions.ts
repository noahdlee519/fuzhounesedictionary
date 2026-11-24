"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { AUDIO_BUCKET, AVATAR_BUCKET } from "@/lib/constants";
import { PROFILE_ORIGIN_CODES, isOriginAnswer } from "@/lib/origins";
import { MAX_RECORDING_NOTE } from "@/lib/constants";
import { localPath } from "@/lib/local-path";

/* How much of someone's origin is shown. "hidden" is still a value the
   database accepts, for accounts from before the origin was required, but it
   is no longer offered: with it, nothing is stored (the scrub trigger in
   supabase/contributor_origin.sql), and the origin is required. */
const PUBLIC_PRECISIONS: string[] = ["area", "locality"];

/* The prompt that asks a signed-in person without an origin for one
   (OriginGate). Returns rather than redirects, so the prompt can close in
   place and the page underneath carries on — a recording held across the
   sign-in is saved as soon as this succeeds. */
export async function saveOrigin(formData: FormData): Promise<{ ok: boolean }> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const areaRaw = String(formData.get("origin_area") ?? "").trim();
  if (!PROFILE_ORIGIN_CODES.includes(areaRaw)) return { ok: false };
  // "I don't speak Fuzhounese" and "Not sure" have no village to keep.
  const locality = isOriginAnswer(areaRaw) ? "" : String(formData.get("origin_locality") ?? "").trim().slice(0, 120);
  const precisionRaw = String(formData.get("origin_precision") ?? "area");
  const precision = PUBLIC_PRECISIONS.includes(precisionRaw) ? precisionRaw : "area";

  // .select: an update that matched no row (no profile) is not an error to
  // supabase-js, and read as saved.
  const { data, error } = await supabase
    .from("profiles")
    .update({ origin_area: areaRaw, origin_locality: locality || null, origin_precision: precision })
    .eq("id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveProfile(formData: FormData) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // An expired session used to make Save do nothing, silently.
  if (!user) redirect("/account");

  const displayName = String(formData.get("display_name") ?? "").trim().slice(0, 80);
  const areaRaw = String(formData.get("origin_area") ?? "").trim();
  const area = PROFILE_ORIGIN_CODES.includes(areaRaw) ? areaRaw : "";
  const locality = isOriginAnswer(area) ? "" : String(formData.get("origin_locality") ?? "").trim().slice(0, 120);

  // Where their Fuzhounese is from is required (Noah, 26 Sep 2026), so the
  // choices are how much of it to show: the county, or the county and village.
  if (!area) redirect("/account?problem=origin#your-fuzhounese");
  const precisionRaw = String(formData.get("origin_precision") ?? "area");
  const precision = PUBLIC_PRECISIONS.includes(precisionRaw) ? precisionRaw : "area";

  // The database trigger scrubs whatever the chosen precision does not publish.
  const { data: updated, error } = await supabase
    .from("profiles")
    .update({
      display_name: displayName || null,
      origin_area: area,
      origin_locality: locality || null,
      origin_precision: precision,
    })
    .eq("id", user.id)
    .select("id");
  // A failed write used to come back as "Changes saved". Say so instead —
  // including an update that matched no row, which is not an error.
  if (error || !updated?.length) redirect("/account?problem=1");

  revalidatePath("/account");
  revalidatePath(`/contributor/${user.id}`);
  // Comes back as ?saved=1, which is what puts the confirmation on screen.
  redirect("/account?saved=1");
}

/* Add or change the note on one of your own recordings, from the account page.
   Runs as the signed-in user: RLS limits the update to rows they contributed,
   and a trigger keeps every column but `note` unchanged
   (supabase/recording_note.sql). */
export async function saveRecordingNote(formData: FormData) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/account");

  const id = String(formData.get("id") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim().slice(0, MAX_RECORDING_NOTE) || null;
  // Where the form was: the account page (default) or an entry page. Only a
  // path on this site is honoured — the same guard as everywhere else.
  const raw = String(formData.get("back") ?? "").trim();
  const back = localPath(raw, "/account?show=recordings");
  const withFlag = (flag: string) => `${back}${back.includes("?") ? "&" : "?"}${flag}`;
  if (!id) redirect(back);

  const { data: row, error } = await supabase
    .from("recordings")
    .update({ note })
    .eq("id", id)
    .eq("contributor_id", user.id)
    .select("entry_id")
    .maybeSingle();
  // No row back means nothing was changed (not theirs, or the note column is
  // not there yet) — say so rather than "saved".
  if (error || !row) redirect(withFlag("problem=1"));

  revalidatePath("/account");
  revalidatePath(`/contributor/${user.id}`);
  if (row?.entry_id) revalidatePath(`/entry/${row.entry_id}`);
  redirect(withFlag("saved=1"));
}

/* Delete the signed-in person's account. What the privacy policy promises:
   profile, email, pending and rejected items go; published words and
   meanings stay in the dictionary, credited to "a contributor"; recordings
   go too if they ask (the checkbox).

   Order matters. Files first (they need the row's URL to find them), then
   recordings if asked, then the auth user — profiles cascades from
   auth.users, and every other table either cascades (votes) or sets its
   contributor column to null, which is what turns a name into "a
   contributor". The action then signs the browser out, because the session
   cookie now points at a user that does not exist. */
export async function deleteAccount(formData: FormData) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  // The form spells the word out; a stray click on a red button is not consent.
  if (String(formData.get("confirm") ?? "").trim().toLowerCase() !== "delete") {
    redirect("/account?problem=confirm#delete");
  }
  const alsoRecordings = formData.get("recordings") === "on";

  const admin = adminClient();
  const uid = user.id;

  // Avatar files live under <uid>/ in the avatars bucket.
  const { data: avatarFiles } = await admin.storage.from(AVATAR_BUCKET).list(uid);
  if (avatarFiles?.length) {
    await admin.storage.from(AVATAR_BUCKET).remove(avatarFiles.map((f) => `${uid}/${f.name}`));
  }

  if (alsoRecordings) {
    const { data: recs } = await admin.from("recordings").select("id, audio_url, entry_id").eq("contributor_id", uid);
    const paths = (recs ?? [])
      .map((r) => audioPath(r.audio_url))
      .filter((p): p is string => Boolean(p));
    if (paths.length) await admin.storage.from(AUDIO_BUCKET).remove(paths);
    const { error } = await admin.from("recordings").delete().eq("contributor_id", uid);
    if (error) throw new Error(error.message);
    for (const r of recs ?? []) revalidatePath(`/entry/${r.entry_id}`);
  }

  // Pending and rejected words are theirs alone; published ones stay.
  const { error: pendErr } = await admin.from("entries").delete().eq("contributor_id", uid).neq("status", "approved");
  if (pendErr) throw new Error(pendErr.message);

  // The same for everything else not yet published, as the privacy page
  // promises: suggestions and reports in review or sent back, and recordings
  // (the person's voice) that were never published, with their files.
  await admin.from("suggestions").delete().eq("contributor_id", uid).neq("status", "approved");
  if (!alsoRecordings) {
    const { data: unpub } = await admin
      .from("recordings")
      .select("id, audio_url")
      .eq("contributor_id", uid)
      .neq("status", "approved");
    const unpubPaths = (unpub ?? []).map((r) => audioPath(r.audio_url)).filter((p): p is string => Boolean(p));
    if (unpubPaths.length) await admin.storage.from(AUDIO_BUCKET).remove(unpubPaths);
    if (unpub?.length) await admin.from("recordings").delete().in("id", unpub.map((r) => r.id));
  }
  // Questions asked of the assistant are kept only until the account goes.
  await admin.from("assistant_usage").delete().or(`user_id.eq.${uid},actor.eq.u:${uid}`);

  const { error } = await admin.auth.admin.deleteUser(uid);
  if (error) throw new Error(error.message);

  await supabase.auth.signOut();
  revalidatePath("/");
  revalidatePath("/learn");
  revalidatePath(`/contributor/${uid}`);
  redirect("/?deleted=1");
}

function audioPath(url: string | null): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${AUDIO_BUCKET}/`;
  const at = url.indexOf(marker);
  if (at < 0) return null;
  try {
    return decodeURIComponent(url.slice(at + marker.length).split("?")[0]) || null;
  } catch {
    return null;
  }
}

/* The × on "N of your edits were accepted": mark them seen, which clears the
   banner and the red dot on the avatar (supabase/approval_notices.sql). */
/* Where a dismissed notice returns to: the tab the person was on (or, from
   the banner's link, the tab with the news), not the bare account page. */
function accountTab(formData?: FormData): string {
  const show = String(formData?.get("show") ?? "");
  return ["words", "meanings", "recordings", "suggestions"].includes(show)
    ? `/account?show=${show}#contributions`
    : "/account";
}

export async function dismissApprovals(formData?: FormData) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/account");
  await supabase.from("profiles").update({ approvals_seen_at: new Date().toISOString() }).eq("id", user.id);
  revalidatePath("/", "layout");
  redirect(accountTab(formData));
}

/* The × on "Congratulations, you are now an editor": shown once. */
export async function dismissEditorWelcome(formData?: FormData) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/account");
  await supabase.from("profiles").update({ editor_welcomed_at: new Date().toISOString() }).eq("id", user.id);
  revalidatePath("/", "layout");
  redirect(accountTab(formData));
}

/* The × on the editor invitation: shown once (editor_invite.sql). */
export async function dismissEditorInvite(formData?: FormData) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/account");
  await supabase.from("profiles").update({ editor_invite_seen_at: new Date().toISOString() }).eq("id", user.id);
  revalidatePath("/", "layout");
  redirect(accountTab(formData));
}

/* Take back one of your own recordings, at any stage: you recorded it,
   listened again, and would rather it were not there. A pending one is
   deleted as you (RLS, "recordings own delete"); anything past pending goes
   through the service role, still only for your own row. The file goes
   after the row, with the service role, and only once the row is confirmed
   gone. Two doors: the form on the account page (withdrawRecordingForm,
   which redirects back with a notice) and the recorder's "Remove it"
   (withdrawRecording, which just says whether it worked). */
async function withdraw(id: string): Promise<boolean> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !id) return false;

  const { data: gone, error } = await supabase
    .from("recordings")
    .delete()
    .eq("id", id)
    .eq("contributor_id", user.id)
    .eq("status", "pending")
    .select("id, entry_id, audio_url");
  let row = gone?.[0];
  // Anything past pending (published by the trust window, kept by an
  // editor, or turned down) is beyond the row policy above, so it goes
  // through the service role, still only for the caller's own recording.
  // Your own voice is yours to take down at any time (Noah, 23 Sep 2026).
  if (!error && !row) {
    const { data: live } = await adminClient()
      .from("recordings")
      .delete()
      .eq("id", id)
      .eq("contributor_id", user.id)
      .select("id, entry_id, audio_url");
    row = live?.[0];
  }
  if (error || !row) return false;

  const path = audioPath(row.audio_url);
  if (path) {
    const { error: fileErr } = await adminClient().storage.from(AUDIO_BUCKET).remove([path]);
    if (fileErr) console.error(`recording ${id} withdrawn but file not removed: ${fileErr.message}`);
  }
  revalidatePath("/account");
  revalidatePath("/editor");
  revalidatePath("/");
  revalidatePath("/browse");
  revalidatePath("/improve");
  revalidatePath("/learn");
  revalidatePath(`/entry/${row.entry_id}`);
  revalidatePath(`/contributor/${user.id}`);
  return true;
}

export async function withdrawRecording(formData: FormData): Promise<{ ok: boolean }> {
  return { ok: await withdraw(String(formData.get("id") ?? "").trim()) };
}

export async function withdrawRecordingForm(formData: FormData) {
  const back = localPath(String(formData.get("back") ?? "").trim(), "/account?show=recordings");
  const ok = await withdraw(String(formData.get("id") ?? "").trim());
  redirect(`${back}${back.includes("?") ? "&" : "?"}${ok ? "withdrawn=1" : "problem=withdraw"}`);
}

/* During the trust window (lib/trust), a recording its contributor has just
   saved goes live at once. The recorder calls this straight after the
   upload. It runs with the service role, but only on the caller's own
   recording, only while it is still pending, and only while the window is
   open. reviewed_at stays empty: that is what keeps it in the editors' queue
   as "live, not yet checked" until one of them keeps it or takes it down. */
export async function publishOwnRecording(formData: FormData): Promise<{ live: boolean; wordPending?: boolean }> {
  const { recordingsTrusted } = await import("@/lib/trust");
  if (!recordingsTrusted()) return { live: false };
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const id = String(formData.get("id") ?? "").trim();
  if (!user || !id) return { live: false };
  const { data, error } = await adminClient()
    .from("recordings")
    .update({ status: "approved", reviewed_at: null, review_notes: null })
    .eq("id", id)
    .eq("contributor_id", user.id)
    .eq("status", "pending")
    .select("entry_id");
  const row = data?.[0];
  if (error || !row) return { live: false };
  /* The take is approved, but it is heard only once its word is live: on a
     word still waiting for an editor (one just added, say) the recorder must
     not say "live on the word's page now" about a page that does not exist
     yet (audit, 11 Oct 2026). */
  const { data: word } = await adminClient().from("entries").select("status").eq("id", row.entry_id).maybeSingle();
  const wordLive = (word as any)?.status === "approved";
  revalidatePath(`/entry/${row.entry_id}`);
  revalidatePath("/");
  revalidatePath("/browse");
  revalidatePath("/improve");
  revalidatePath("/editor");
  return wordLive ? { live: true } : { live: false, wordPending: true };
}
