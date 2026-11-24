// ---------------------------------------------------------------------------
//  Where a contributor's Fuzhounese comes from.
//  The 11 cities/counties of the Houguan (侯官) group — Fuzhou dialect proper —
//  plus Matsu, the neighbouring Eastern Min areas, and catch-alls.
//  Codes are stored in the database; never renumber or rename an existing one.
// ---------------------------------------------------------------------------

export interface OriginArea {
  code: string;
  label: string;   // English
  hanzi: string;
  group: string;
}

export const ORIGIN_AREAS: OriginArea[] = [
  // Fuzhou municipal districts — the city itself
  { code: "gulou",    label: "Gulou",    hanzi: "鼓樓", group: "Fuzhou city" },
  { code: "taijiang", label: "Taijiang", hanzi: "台江", group: "Fuzhou city" },
  { code: "cangshan", label: "Cangshan", hanzi: "倉山", group: "Fuzhou city" },
  { code: "mawei",    label: "Mawei",    hanzi: "馬尾", group: "Fuzhou city" },
  { code: "jinan",    label: "Jin'an",   hanzi: "晉安", group: "Fuzhou city" },
  { code: "fuzhou_unsure", label: "Fuzhou city (not sure which district)", hanzi: "福州", group: "Fuzhou city" },

  // The rest of the Houguan group
  { code: "changle",  label: "Changle",  hanzi: "長樂", group: "Fuzhou prefecture" },
  { code: "fuqing",   label: "Fuqing",   hanzi: "福清", group: "Fuzhou prefecture" },
  { code: "minhou",   label: "Minhou",   hanzi: "閩侯", group: "Fuzhou prefecture" },
  { code: "lianjiang",label: "Lianjiang",hanzi: "連江", group: "Fuzhou prefecture" },
  { code: "luoyuan",  label: "Luoyuan",  hanzi: "羅源", group: "Fuzhou prefecture" },
  { code: "minqing",  label: "Minqing",  hanzi: "閩清", group: "Fuzhou prefecture" },
  { code: "yongtai",  label: "Yongtai",  hanzi: "永泰", group: "Fuzhou prefecture" },
  { code: "pingtan",  label: "Pingtan",  hanzi: "平潭", group: "Fuzhou prefecture" },
  { code: "gutian",   label: "Gutian",   hanzi: "古田", group: "Fuzhou prefecture" },
  { code: "pingnan",  label: "Pingnan",  hanzi: "屏南", group: "Fuzhou prefecture" },

  // Beyond
  { code: "matsu",    label: "Matsu Islands (Lienchiang)", hanzi: "馬祖", group: "Beyond Fuzhou" },
  { code: "ningde",   label: "Ningde area (Funing)",       hanzi: "寧德", group: "Beyond Fuzhou" },
  { code: "fujian_other", label: "Elsewhere in Fujian",    hanzi: "福建", group: "Beyond Fuzhou" },
  { code: "overseas", label: "Overseas community",         hanzi: "海外", group: "Beyond Fuzhou" },
];

export const ORIGIN_AREA_CODES: string[] = ORIGIN_AREAS.map((a) => a.code);

/* Answers to "Where is your Fuzhounese from?" that are not a place (Noah,
   24 Nov 2026): someone who does not speak it — a learner, or a grandchild
   recording a grandparent — and someone who does not know. They count as an
   answer (the prompt goes away and they can contribute), but they are not
   places: originArea() and formatOrigin() return null for them, so nothing
   shows beside their recordings or on their profile, and the stats, maps,
   filters and feeds leave them out. Like the area codes, they are stored. */
export const ORIGIN_ANSWERS = [
  { code: "no_fuzhounese", label: "I don't speak Fuzhounese", zh: "我不會講福州話" },
  { code: "not_sure", label: "Not sure", zh: "不確定" },
] as const;

const ANSWER_CODES: string[] = ORIGIN_ANSWERS.map((a) => a.code);

/** Every value a profile's origin may hold: a place, or one of the answers above. */
export const PROFILE_ORIGIN_CODES: string[] = [...ANSWER_CODES, ...ORIGIN_AREA_CODES];

/** True for "I don't speak Fuzhounese" and "Not sure". */
export function isOriginAnswer(code: string | null | undefined): boolean {
  return Boolean(code && ANSWER_CODES.includes(code));
}

export const ORIGIN_GROUPS: string[] = Array.from(new Set(ORIGIN_AREAS.map((a) => a.group)));

export function originArea(code: string | null | undefined): OriginArea | null {
  if (!code) return null;
  return ORIGIN_AREAS.find((a) => a.code === code) ?? null;
}

/** "Sanxi, Changle 長樂" — the one-line public form. */
export function formatOrigin(
  code: string | null | undefined,
  locality: string | null | undefined
): string | null {
  const area = originArea(code);
  if (!area) return null;
  const place = `${area.label} ${area.hanzi}`;
  const town = (locality ?? "").trim();
  return town ? `${town}, ${place}` : place;
}

export const ORIGIN_PRECISIONS = ["hidden", "area", "locality"] as const;
export type OriginPrecision = (typeof ORIGIN_PRECISIONS)[number];

/** A place's name for a Chinese reader: its characters, or for the areas
 *  whose English label is a description, the description in Chinese (the
 *  same wording as the account page's place list). */
const ORIGIN_ZH: Record<string, string> = {
  fuzhou_unsure: "福州市區（不確定哪一區）",
  matsu: "馬祖（連江）",
  ningde: "寧德一帶（福寧）",
  fujian_other: "福建其他地方",
  overseas: "海外社群",
};
export function originLabel(a: { code: string; label: string; hanzi: string }, lang: "en" | "zh"): string {
  return lang === "zh" ? ORIGIN_ZH[a.code] ?? a.hanzi : `${a.label} ${a.hanzi}`;
}
