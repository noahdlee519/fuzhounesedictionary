"use client";

import { useEffect, useRef, useState } from "react";
import Assistant from "./Assistant";
import { useL } from "./LangProvider";

/* The big search box: a 56px field with a magnifier inside it and no button
   — Enter (or the keyboard's Search key) submits. A line beneath says how
   large the dictionary is and what to try. Optionally a small "Ask the
   assistant" button that unfolds the assistant panel under the box. */

const NARROW = "(max-width: 639px)";

export function Magnifier({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M11 11l4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export default function SearchBar({
  defaultValue = "",
  signedIn = false,
  focus = true,
  assistant = false,
  askOpen: askOpen0 = false,
  id = "site-search",
  hint,
  after,
  placeholderFull: placeholderFull0,
  placeholderShort: placeholderShort0,
  label: label0,
}: {
  defaultValue?: string;
  signedIn?: boolean;
  /** Focus the box on arrival (the home page). Off where the box is one
   *  thing among many, as on the word list. */
  focus?: boolean;
  /** Show a small "Ask the assistant" button that unfolds the panel. */
  assistant?: boolean;
  /** Start with the assistant panel unfolded — used when a search found
   *  nothing, where asking in words is the obvious next move. */
  askOpen?: boolean;
  /** Element id, so two boxes on one page never share one. */
  id?: string;
  /** A line under the box: how many entries, what to try. */
  hint?: React.ReactNode;
  /** Something at the right end of that line — a link to the assistant. */
  after?: React.ReactNode;
  placeholderFull?: string;
  placeholderShort?: string;
  label?: string;
}) {
  const L = useL();
  const placeholderFull = placeholderFull0 ?? L("Search for a word", "搜尋一個詞");
  const placeholderShort = placeholderShort0 ?? L("Search for a word", "搜尋一個詞");
  const label = label0 ?? L("Search the dictionary", "搜尋辭典");
  // autoFocus is acted on when the element mounts, so it has to be right on
  // the very first client render — an effect is too late, and the phone
  // keyboard had already opened on every visit. React never renders autoFocus
  // as an attribute, so a server/client difference here is harmless.
  const [focusOnMount] = useState(
    () => focus && !(typeof window !== "undefined" && window.matchMedia(NARROW).matches)
  );

  // The placeholder IS an attribute, and React does not patch attributes that
  // differ between server and client, so this one starts as the server
  // rendered it and is switched in an effect.
  const [narrow, setNarrow] = useState(false);
  const [askOpen, setAskOpen] = useState(askOpen0);
  /* "Ask the assistant" used to only unfold the panel, with an empty box of
     its own: people who had typed a question in the search box and pressed
     it expected it to be asked, and saw it seemingly thrown away (Noah,
     27 Oct 2026). Now whatever is in the search box is asked. */
  const box = useRef<HTMLInputElement>(null);
  const [handOver, setHandOver] = useState<{ q: string; n: number } | null>(null);
  function askAssistant() {
    const q = (box.current?.value ?? "").trim();
    if (q && q !== handOver?.q) {
      setAskOpen(true);
      setHandOver({ q, n: Date.now() });
      return;
    }
    setAskOpen((o) => !o);
  }

  // Reference to the hidden search ID input.
  const searchIdRef = useRef<HTMLInputElement>(null);

  // Generate a new ID whenever the user submits a search.
  function handleSubmit() {
    if (searchIdRef.current) {
      searchIdRef.current.value = crypto.randomUUID();
    }
  }


  useEffect(() => {
    const mq = window.matchMedia(NARROW);
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return (
    <div>
            <form
        action="/"
        method="get"
        role="search"
        className="relative"
        onSubmit={handleSubmit}
      >
        <input
          ref={searchIdRef}
          type="hidden"
          name="search_id"
        />
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <Magnifier className="pointer-events-none absolute left-[18px] top-1/2 h-4 w-4 -translate-y-1/2 opacity-45" />
        <input
          id={id}
          ref={box}
          type="search"
          name="q"
          autoComplete="off"
          defaultValue={defaultValue}
          autoFocus={focusOnMount}
          placeholder={narrow ? placeholderShort : placeholderFull}
          className="ui h-14 w-full rounded-sm border border-ink bg-paper pl-[46px] pr-5 text-[17px] tracking-[-.01em] text-ink outline-none transition-colors placeholder:text-inkMute focus:border-lacquer focus:bg-paper focus-visible:outline-none"
        />
      </form>

      {(hint || assistant || after) && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {/* The hint is inset a hair to sit under the text in the box; the
              button is not, so its right edge lines up with the box's. */}
          {hint ? <p className="footnote px-1">{hint}</p> : <span />}
          {after}
          {assistant && (
            <button
              type="button"
              onClick={askAssistant}
              aria-expanded={askOpen}
              aria-controls={`${id}-ask`}
              className={"btn btn-sm " + (askOpen ? "btn-primary" : "btn-ghost")}
            >
              {L("Ask the assistant", "問問助手")}
              <span aria-hidden className={"text-[10px] transition-transform " + (askOpen ? "rotate-90" : "")}>
                &#9656;
              </span>
            </button>
          )}
        </div>
      )}
      {assistant && (
        <div id={`${id}-ask`} className={askOpen ? "mt-4" : ""}>
          {/* onHeld: back from signing in with a question held, the panel
              opens to show it being asked. */}
          <Assistant open={askOpen} signedIn={signedIn} onHeld={() => setAskOpen(true)} ask={handOver} />
        </div>
      )}
    </div>
  );
}
