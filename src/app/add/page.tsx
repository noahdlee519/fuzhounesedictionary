import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import SignInGate from "@/components/SignInGate";
import SubmitForm from "./SubmitForm";
import ContributeTabs from "@/components/ContributeTabs";
import type { Metadata } from "next";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { originArea } from "@/lib/origins";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const L = pick(getLang());
  return {
    title: L("Add a word", "新增詞條"),
    description: L(
      "Contribute a Fuzhounese word: characters, romanization, meanings, a recording, and where your variant is from.",
      "貢獻一個福州話詞：漢字、羅馬字、意思、錄音，以及你的講法來自哪裡。"
    ),
    alternates: { canonical: "/add" },
  };
}

export default async function SubmitPage({
  searchParams,
}: {
  searchParams: { romanization?: string; success?: string };
}) {
  const L = pick(getLang());
  const { user, profile: me } = await getSessionUser();

  if (searchParams.success) {
    return (
      <div className="space-y-8">
        <ContributeTabs active="add" />
        <div className="max-w-lg space-y-4 rounded-sm border border-rule bg-surface p-8">
          <p className="h2">{L("Thank you", "謝謝你")}</p>
          <p className="text-inkSoft">
            {me?.is_editor
              ? L("Your word is published—as an editor, what you add goes live straight away.", "你的詞已經刊出——你是編輯，新增的內容會直接上線。")
              : L("Your word is in the review queue. An editor will read it before it goes live, and it will show on your account page meanwhile.", "你的詞已進入審核佇列。編輯看過後才會上線，在此之前可以在你的帳號頁看到它。")}
          </p>
          {/* The way on (Noah, 11 Oct 2026). Someone who has just added a word
              is a speaker, and recording words that are already here is the
              quicker thing to do next, so it comes first; adding another word
              is the second choice. */}
          <div className="space-y-3 border-t border-rule pt-4">
            <p className="text-sm text-inkSoft">
              {L(
                "While you're here: many words still have no recording. Say a few, one after another.",
                "順便一提：還有很多詞沒有人錄過。可以一個接一個錄幾個。"
              )}
            </p>
            <Link href="/improve?need=recording#quick" className="btn btn-primary btn-sm">
              {L("Record words that need a voice →", "錄幾個還沒有聲音的詞 →")}
            </Link>
          </div>
          <div className="flex flex-wrap gap-5 text-sm">
            <Link href="/add" className="link">{L("Add another word", "再新增一個詞")}</Link>
            <Link href="/account" className="link">{L("My submissions", "我的投稿")}</Link>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="space-y-8">
        <ContributeTabs active="add" />
        <SignInGate
          kind="add"
          title={L("Sign in to add a word", "登入後即可新增詞條")}
          text={L("Add a word you know that is not here yet: its characters or romanization, one English meaning, and a recording if you like. An editor reads it before it appears, and it is credited to you.", "把你知道、辭典裡還沒有的詞加進來：寫上漢字或羅馬字、一個英文意思，想錄音也可以。編輯看過後才會刊出，並會註明是你的貢獻。")}
          next="/add"
        />
      </div>
    );
  }

  const supabase = createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("origin_area, origin_locality, is_editor")
    .eq("id", user.id)
    .maybeSingle();
  // "I don't speak Fuzhounese" or "Not sure" on the profile is no place to
  // offer as the word's: the form starts at "Not specified".
  const place = originArea(profile?.origin_area);
  const defaultArea = place ? place.code : "";
  const originLocality = place ? profile?.origin_locality ?? "" : "";

  return (
    <div className="space-y-6">
      <ContributeTabs active="add" />
      <p className="max-w-[60ch] text-[17px] leading-relaxed text-inkSoft">
        {/* Wording from Noah, 23 Sep 2026; "here" links to all the words. */}
        {L("Fill out the dictionary by adding a Fuzhounese word that isn't ", "把")}
        <Link href="/browse" className="text-lacquer hover:underline">{L("here", "辭典裡")}</Link>
        {L(
          " yet. Fill in all that you can (only the word and one English meaning are required) and record audio if possible. An editor will read it before it goes live.",
          "還沒有的福州話詞加進來，一起充實辭典。能填多少就填多少（只有詞本身和一個英文意思是必填的），可以的話也錄個音。編輯看過後才會刊出。"
        )}
      </p>
      <SubmitForm
        userId={user.id}
        isEditor={Boolean(profile?.is_editor)}
        initialRomanization={searchParams.romanization ?? ""}
        defaultOriginArea={defaultArea}
        defaultOriginLocality={originLocality}
      />
    </div>
  );
}
