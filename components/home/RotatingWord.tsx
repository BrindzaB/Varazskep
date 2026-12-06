"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

// The words stack in a track that slides up one step at a time; the pill around them takes
// the width of the current word and alternates blue and magenta. With reduced motion the
// first word stays put.
const COLORS = ["#0fa0e4", "#e5197f"];
const LINE = 1.12; // em, the pill's height
// em, the track's step: taller than the pill, so the descenders of the word that just
// left (p, g, j) are already above the pill and never peek in at its top edge.
const STEP = 1.6;

export default function RotatingWord({
  words,
  interval = 2400,
}: {
  words: string[];
  interval?: number;
}) {
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState<number | null>(null);
  const itemRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % words.length), interval);
    return () => window.clearInterval(id);
  }, [words.length, interval]);

  useLayoutEffect(() => {
    const measure = () => {
      const el = itemRefs.current[index];
      if (el) setWidth(el.offsetWidth);
    };
    measure();
    // The web font can land after the first measure and change the word widths.
    document.fonts?.ready.then(measure);
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [index]);

  return (
    <span
      aria-hidden="true"
      className="mt-[0.1em] inline-block overflow-hidden rounded-[0.22em] px-[0.2em] align-top text-white transition-[width,background-color] duration-500 ease-[cubic-bezier(.3,.7,.2,1)] motion-reduce:transition-none"
      style={{
        height: `${LINE}em`,
        lineHeight: `${LINE}em`,
        width: width === null ? undefined : `calc(${width}px + 0.4em)`,
        backgroundColor: COLORS[index % COLORS.length],
      }}
    >
      <span
        className="block text-left transition-transform duration-[550ms] ease-[cubic-bezier(.5,0,.2,1)] motion-reduce:transition-none"
        style={{ transform: `translateY(-${index * STEP}em)` }}
      >
        {words.map((word, i) => (
          <span
            key={word}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            className="table whitespace-nowrap"
            style={{ height: `${STEP}em` }}
          >
            {word}
          </span>
        ))}
      </span>
    </span>
  );
}
