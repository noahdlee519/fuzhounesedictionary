import Link from "next/link";
import { recordingsTrusted } from "@/lib/trust";
import HeroMark from "@/components/HeroMark";
import HoverDetails from "@/components/HoverDetails";
import SiniticTree from "@/components/SiniticTree";
import type { Metadata } from "next";
import ZoomMap from "@/components/ZoomMap";
import { FUJIAN_MAP } from "./fujian-map";
import { translator, pick, type Key } from "@/lib/i18n";
import { getLang } from "@/lib/lang";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const L = pick(getLang());
  return {
    title: L("About", "關於"),  // the root layout appends " · Fuzhounese-English Dictionary"
    description: L(
      "The story behind the collaborative Fuzhounese-English dictionary, where Fuzhounese is spoken, how the dictionary is built, and the person who built it.",
      "這部協作的福州話–英文辭典背後的故事：福州話在哪裡使用、辭典怎麼建立，以及建立它的人。"
    ),
    alternates: { canonical: "/about" },
  };
}

/* The About page, in the 9 Sep 2026 design: Noah's story as the hero, the
   dictionary's numbers, the two maps under "Where it is spoken", how the
   dictionary is built beside the ways to help that are not recording, and
   the developer. */

export default async function AboutPage() {
  const lang = getLang();
  const t = translator(lang);
  const L = pick(lang);

  /* A string with "[text](href)" links in it, rendered with the links in
     red. Internal paths go through next/link; mailto and http through <a>. */
  const rich = (text: string) => {
    const out: React.ReactNode[] = [];
    const re = /\[([^\]]+)\]\(([^)]+)\)/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      if (m.index > last) out.push(text.slice(last, m.index));
      const [, label, href] = m;
      out.push(
        href.startsWith("/") ? (
          <Link key={m.index} href={href} className="link">{label}</Link>
        ) : (
          <a key={m.index} href={href} className="link">{label}</a>
        )
      );
      last = m.index + m[0].length;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
  };

  /* The same "[text](href)" marker, but split into the words before the
     phrase, the phrase, and the words after it, so a translator can put the
     marked phrase anywhere in the sentence. */
  const split = (text: string) => {
    const m = /\[([^\]]+)\]\([^)]+\)/.exec(text);
    if (!m) return { before: text, label: text, after: "" };
    return {
      before: text.slice(0, m.index),
      label: m[1],
      after: text.slice(m.index + m[0].length),
    };
  };

  const list = (keys: Key[], extra?: React.ReactNode) => (
    <ul className="mt-4">
      {keys.map((k) => (
        <li key={k} className="border-b border-rule py-3 leading-relaxed text-ink">
          {rich(t(k))}
        </li>
      ))}
      {extra && (
        <li className="border-b border-rule py-3 leading-relaxed text-ink">{extra}</li>
      )}
    </ul>
  );

  /* Places to find other people who speak it. All of them are off this site, so
     they open in a new tab the way the developer's own links do. */
  const COMMUNITY: { key: Key; href: string }[] = [
    { key: "about.help.5.discord", href: "https://discord.gg/r9NAFS6Uvm" },
    { key: "about.help.5.fza", href: "https://www.fuzhouamerica.org/" },
    { key: "about.help.5.reddit", href: "https://www.reddit.com/r/ChineseLanguage/" },
    { key: "about.help.5.fuzhounese", href: "https://www.reddit.com/r/fuzhounese/" },
  ];

  /* The last item on the help list folds open rather than linking out, on the
     same <details> idiom as the guide sections. With a mouse it also opens on
     hover (HoverDetails); everywhere else it is a plain <details>. */
  const involved = split(t("about.help.5"));
  const community = (
    <HoverDetails
      className="group"
      summaryClassName="cursor-pointer list-none marker:content-none [&::-webkit-details-marker]:hidden"
      summary={
        <>
          {involved.before}
          <span className="link group-hover:underline">{involved.label}</span>
          {involved.after}
        </>
      }
    >
      <ul className="mt-2 space-y-1.5 border-l border-rule pl-4">
        {COMMUNITY.map((c) => (
          <li key={c.href}>
            <a href={c.href} target="_blank" rel="noreferrer" className="link text-[15px]">
              {t(c.key)}
            </a>
          </li>
        ))}
      </ul>
    </HoverDetails>
  );

  return (
    <article className="-my-10">
      {/* Hero: the story */}
      {/* On a screen wider than it is tall and at least 1024px, the story
          shares the hero with the family tree of Chinese (SiniticTree), and
          the 福州話 watermark steps aside for it. Elsewhere, the story alone. */}
      <section className="relative isolate z-10 pb-14 pt-20 max-[760px]:pb-9 max-[760px]:pt-11 landscape:lg:grid landscape:lg:grid-cols-[minmax(0,1fr)_300px] landscape:lg:gap-x-14">
        <HeroMark className="landscape:lg:hidden" />
        <div className="min-w-0">
          <p className="eyebrow">{t("nav.about")}</p>
          <h1 className="h1 mt-2 max-w-[30ch] [text-wrap:balance]">{t("about.h")}</h1>
          <p className="read mt-6 text-[17px] leading-relaxed text-inkSoft">{t("about.p2")}</p>
          <p className="read mt-4 text-[17px] leading-relaxed text-inkSoft">{t("about.p3")}</p>
        </div>
        <aside className="hidden landscape:lg:block landscape:lg:pt-2">
          <SiniticTree
            caption={t("about.tree.caption")}
            ariaLabel={L(
              "The Chinese language family: ten groups, with Min divided into coastal and inland Min; Fuzhounese is in the Houguan subgroup of Eastern Min, a coastal Min language.",
              "漢語族譜：十大方言區，閩語又分沿海閩語與內陸閩語；福州話屬於閩東語侯官片，是一種沿海閩語。"
            )}
            sourcesLabel={L("Sources", "資料來源")}
            legend={{
              north: t("about.tree.north"),
              central: t("about.tree.central"),
              south: t("about.tree.south"),
              min: t("about.tree.min"),
            }}
            sources={[
              { label: t("about.tree.src1"), href: "https://en.wikipedia.org/wiki/Language_Atlas_of_China" },
              { label: t("about.tree.src2"), href: "https://www.cambridge.org/9780521296533" },
            ]}
          />
        </aside>
      </section>

      <hr className="rule-bleed" />

      {/* Where it is spoken */}
      <section className="sec">
        <h2 className="h2">{t("about.where.h")}</h2>
        <p className="read mt-3 text-[17px] leading-relaxed text-inkSoft">{t("about.where.p")}</p>
        <div className="mt-10 grid items-center gap-x-12 gap-y-10 md:grid-cols-[2fr_3fr]">
          <figure>
            <div
              className="w-full [&>svg]:h-auto [&>svg]:w-full"
              // role and aria-label are on the <svg> root itself.
              dangerouslySetInnerHTML={{
                __html: lang === "zh"
                  ? FUJIAN_MAP.replace(
                      /aria-label="[^"]*"/,
                      'aria-label="中國東南的福建省地圖，標出省會福州，並以陰影標示講閩東語的福州、寧德兩地"'
                    )
                  : FUJIAN_MAP,
              }}
            />
            <figcaption className="footnote mt-3">{t("about.map.fujian")}</figcaption>
          </figure>
          <figure>
            <ZoomMap
              src="/diaspora-map.svg"
              alt={L(
                "World map of where Fuzhounese is spoken—Fuzhou in eastern Fujian, China, and diaspora communities in New York, Toronto, London, Tokyo, Kuala Lumpur, Singapore, Sibu, Jakarta and Sydney.",
                "福州話使用地區的世界地圖：中國福建東部的福州，以及紐約、多倫多、倫敦、東京、吉隆坡、新加坡、詩巫、雅加達和雪梨的海外社群。"
              )}
              width={520}
              height={264}
            />
            <figcaption className="footnote mt-3">{t("about.map.world")}</figcaption>
          </figure>
        </div>
      </section>
      <hr className="rule-bleed" />

      {/* How it is built · other ways to help */}
      <section className="sec">
        <div className="grid gap-14 md:grid-cols-2 max-[900px]:gap-11">
          <div>
            <h2 className="h2">{t("about.built.h")}</h2>
            {list(["about.built.1", recordingsTrusted() ? "about.built.2.trust" : "about.built.2", "about.built.3", "about.built.4"])}
          </div>
          <div className="space-y-12">
            {/* The partnership with SeeDict (米时典), the Fuzhou-based
                dictionary, right above the ways to help (Noah, 11 Nov 2026).
                A collaborator rather than only a source: it also leads the
                Sources list on Learn. */}
            <div>
              <h2 className="h2">{t("about.seedict.h")}</h2>
              <p className="mt-4 leading-relaxed text-inkSoft">{rich(t("about.seedict.p"))}</p>
              {list(["about.seedict.1", "about.seedict.2"])}
            </div>
            <div>
              <h2 className="h2">{t("about.help.h")}</h2>
              {list(["about.help.2", "about.help.3", "about.help.4"], community)}
            </div>
          </div>
        </div>
      </section>
      <hr className="rule-bleed" />

      {/* The people behind it: Noah, who founded and runs it, Jon, Owen and Evan.
          On wider screens each photo starts level with the name, the role
          sitting above the name in the text column; on phones the photo
          comes first, then role, name and blurb. */}
      <section className="sec-sm space-y-8">
        <h2 className="h2">{t("about.team")}</h2>
        <div className="grid items-start sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-x-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/noah.jpg"
            alt="Noah Lee"
            width={144}
            height={144}
            loading="lazy"
            decoding="async"
            className="h-36 w-36 rounded-sm object-cover ring-1 ring-rule sm:col-start-1 sm:row-start-2"
          />
          <p className="eyebrow mb-2 mt-6 sm:col-start-2 sm:row-start-1 sm:mt-0">{t("about.founder")}</p>
          <div className="sm:col-start-2 sm:row-start-2">
            <h3 className="h3">Noah Lee</h3>
            <p className="mt-2 max-w-[52ch] text-inkSoft">{t("about.dev.p")}</p>
            <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
              <a href="mailto:noahdlee519@gmail.com" className="link">
                noahdlee519@gmail.com
              </a>
              <span aria-hidden="true" className="text-ruleStrong">|</span>
              <a href="https://noahdarwinlee.com" target="_blank" rel="noreferrer" className="link">
                noahdarwinlee.com
              </a>
            </p>
          </div>
        </div>

        <div className="grid items-start sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-x-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/jon.jpg"
            alt="Jon Dong"
            width={144}
            height={144}
            loading="lazy"
            decoding="async"
            className="h-36 w-36 rounded-sm object-cover ring-1 ring-rule sm:col-start-1 sm:row-start-2"
          />
          <p className="eyebrow mb-2 mt-6 sm:col-start-2 sm:row-start-1 sm:mt-0">{t("about.dev")}</p>
          <div className="sm:col-start-2 sm:row-start-2">
            <h3 className="h3">Jon Dong</h3>
            <p className="mt-2 max-w-[52ch] text-inkSoft">{t("about.jon.p")}</p>
          </div>
        </div>

        <div className="grid items-start sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-x-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/owen.jpg"
            alt="Owen Yang"
            width={144}
            height={144}
            loading="lazy"
            decoding="async"
            className="h-36 w-36 rounded-sm object-cover ring-1 ring-rule sm:col-start-1 sm:row-start-2"
          />
          <p className="eyebrow mb-2 mt-6 sm:col-start-2 sm:row-start-1 sm:mt-0">{t("about.editor")}</p>
          <div className="sm:col-start-2 sm:row-start-2">
            <h3 className="h3">Owen Yang</h3>
            <p className="mt-2 max-w-[52ch] text-inkSoft">{t("about.owen.p")}</p>
          </div>
        </div>

        <div className="grid items-start sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-x-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/evan.jpg"
            alt="Evan Lian"
            width={144}
            height={144}
            loading="lazy"
            decoding="async"
            className="h-36 w-36 rounded-sm object-cover ring-1 ring-rule sm:col-start-1 sm:row-start-2"
          />
          <p className="eyebrow mb-2 mt-6 sm:col-start-2 sm:row-start-1 sm:mt-0">{t("about.editor")}</p>
          <div className="sm:col-start-2 sm:row-start-2">
            <h3 className="h3">Evan Lian</h3>
            <p className="mt-2 max-w-[52ch] text-inkSoft">{t("about.evan.p")}</p>
          </div>
        </div>
      </section>
    </article>
  );
}
