"use client";

import { useState } from "react";
import { ORIGIN_ANSWERS, ORIGIN_AREAS, ORIGIN_GROUPS, isOriginAnswer } from "@/lib/origins";
import { useL } from "./LangProvider";

/* Chinese for the list's group headings, and for the few choices whose
   English label is a description rather than a place name. Place names keep
   their "Changle 長樂" form in both languages. */
const GROUP_ZH: Record<string, string> = {
  "Fuzhou city": "福州市區",
  "Fuzhou prefecture": "福州其他縣市",
  "Beyond Fuzhou": "福州以外",
};
const AREA_ZH: Record<string, string> = {
  fuzhou_unsure: "福州市區（不確定哪一區）",
  matsu: "馬祖（連江）",
  ningde: "寧德一帶（福寧）",
  fujian_other: "福建其他地方",
  overseas: "海外社群",
};

/* The two "where your Fuzhounese is from" fields, on the account page and in
   the prompt that asks for them (OriginGate). The second one's label follows
   the first: a town or village for somewhere in Fuzhou, but a city, region or
   country for someone in an overseas community.

   The county or district is required (Noah, 26 Sep 2026): every recording
   and word says where its Fuzhounese is from. The village stays optional.

   The list starts with two answers that are not places (Noah, 24 Nov 2026):
   "I don't speak Fuzhounese" and "Not sure". With either chosen there is no
   place to show, so the village field and the "What may we show publicly?"
   choice (which lives here for that reason) are hidden. */
export default function OriginPlaceFields({
  area,
  locality,
  precision = "area",
  labelCls,
  inputCls,
}: {
  area: string;
  locality: string;
  precision?: "area" | "locality";
  labelCls: string;
  inputCls: string;
}) {
  const L = useL();
  const [chosen, setChosen] = useState(area);
  const overseas = chosen === "overseas";
  const noPlace = isOriginAnswer(chosen);
  return (
    <>
    <div className="grid gap-4 sm:grid-cols-2">
      {/* With the village field hidden, the list takes its room, so "I don't
          speak Fuzhounese" is not cut off. */}
      <label className={noPlace ? "block sm:col-span-2" : "block"}>
        <span className={labelCls}>{L("County or district", "縣／區")}</span>
        <select name="origin_area" required value={chosen} onChange={(e) => setChosen(e.target.value)} className={inputCls}>
          <option value="" disabled>
            {L("Choose…", "請選擇…")}
          </option>
          {ORIGIN_ANSWERS.map((a) => (
            <option key={a.code} value={a.code}>
              {L(a.label, a.zh)}
            </option>
          ))}
          {ORIGIN_GROUPS.map((g) => (
            <optgroup key={g} label={L(g, GROUP_ZH[g] ?? g)}>
              {ORIGIN_AREAS.filter((a) => a.group === g).map((a) => (
                <option key={a.code} value={a.code}>
                  {AREA_ZH[a.code] ? L(`${a.label} ${a.hanzi}`, AREA_ZH[a.code]) : `${a.label} ${a.hanzi}`}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      {/* Hidden, not removed, so a village typed before switching to "Not
          sure" comes back if they switch again; the server drops it. */}
      <label className={noPlace ? "hidden" : "block"}>
        <span className={labelCls}>
          {overseas ? L("City, region or country", "城市、地區或國家") : L("Town, village or neighbourhood", "鄉鎮、村或社區")}
          <span className="font-normal tracking-normal text-inkFaint [font-variant-caps:normal]"> {L("(optional)", "（選填）")}</span>
        </span>
        <input
          name="origin_locality"
          defaultValue={locality}
          placeholder={overseas ? L("e.g. New York, or Sibu, Malaysia", "例如：紐約，或馬來西亞詩巫") : L("e.g. Jinfeng, or 金峰镇", "例如：金峰鎮，或 Jinfeng")}
          className={inputCls}
        />
      </label>
    </div>

    {!noPlace && (
      <fieldset className="space-y-2">
        <legend className={labelCls}>{L("What may we show publicly?", "可以公開顯示哪些資訊？")}</legend>
        {(
          [
            ["area", L("County or district only", "只顯示縣或區"), L("e.g. “Changle 長樂”. The village is not stored.", "例如「Changle 長樂」。不儲存鄉鎮／村。")],
            ["locality", L("County and village", "顯示縣／區和鄉鎮／村"), L("e.g. “Jinfeng, Changle 長樂”.", "例如「Jinfeng, Changle 長樂」。")],
          ] as const
        ).map(([value, title, note]) => (
          <label key={value} className="flex items-start gap-3">
            <input
              type="radio"
              name="origin_precision"
              value={value}
              defaultChecked={precision === value}
              className="mt-1.5 accent-lacquer"
            />
            <span className="text-sm">
              <span className="font-medium">{title}</span>
              <span className="block text-inkFaint">{note}</span>
            </span>
          </label>
        ))}
      </fieldset>
    )}
    </>
  );
}
