import type { CategoryIconKey } from "@/lib/shop/categoryIcons";

// 24×24 pictograms for the category tiles. The generic shapes (grid, bag, gift, image,
// puzzle, phone, key, tag) follow Lucide (ISC licence); the garments, the mug, the pillow and the
// tote and gym bags are drawn here because Lucide has no sweatshirt, polo, pillow, canvas
// tote or drawstring bag.
//
// Duotone: the object's body (a `fill` shape) is painted with the CSS variable
// --icon-fill, the outline with currentColor. Without the variable the body stays empty,
// so the icon reads as a plain line drawing (e.g. in the admin picker).
type Shape = string | { d: string; fill: true };
const fill = (d: string): Shape => ({ d, fill: true });

const PATHS: Record<CategoryIconKey, Shape[]> = {
  all: [
    fill("M4 3h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"),
    fill("M14 3h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"),
    fill("M14 13h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z"),
    fill("M4 13h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z"),
  ],
  tshirt: [
    fill("M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"),
  ],
  sweatshirt: [
    // Long sleeves with cuffs, ribbed hem.
    fill("M9 2.5 5 4 2 15l3 1 2-6v11h10V10l2 6 3-1-3-11-4-1.5a3 3 0 0 1-6 0z"),
    "M7 18h10",
    "M2.4 13.6l3 1",
    "M21.6 13.6l-3 1",
  ],
  polo: [
    fill("M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"),
    // Collar points and button placket.
    "M8 2l2 4 2-2 2 2 2-4",
    "M12 4v6",
  ],
  mug: [
    fill("M4 8h12v9a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"),
    "M16 10h1a3 3 0 0 1 0 6h-1",
    "M8 2v3",
    "M12 2v3",
  ],
  pillow: [
    // Square cushion with pinched corners and a centre tuft.
    fill("M4 5c3 1.2 13 1.2 16 0-1.2 3-1.2 11 0 14-3-1.2-13-1.2-16 0 1.2-3 1.2-11 0-14z"),
    "M12 12h.01",
  ],
  bag: [
    fill("M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"),
    "M3 6h18",
    "M16 10a4 4 0 0 1-8 0",
  ],
  tote: [
    // Canvas tote: wide, slightly tapered body and a long strap.
    fill("M3.5 10h17l-.7 11H4.2z"),
    "M8 10 9.2 3.8c.2-.6.5-.8 1-.8h3.6c.5 0 .8.2 1 .8L16 10",
  ],
  gymbag: [
    // Drawstring bag: ruffled top, cords looping up and down to the bottom corners.
    fill("M8 8h8l2.5 12.5H5.5z"),
    "M8 8c1.3.8 2.7.8 4 0s2.7-.8 4 0",
    "M12 8V6",
    "M12 6C10 2 6.5 2 6 5s-.5 10-.5 15.5",
    "M12 6c2-4 5.5-4 6-1s.5 10 .5 15.5",
  ],
  gift: [
    fill("M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7z"),
    fill("M4 8h16a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"),
    "M12 8v13",
    "M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5",
  ],
  image: [
    fill("M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"),
    "M9 7a2 2 0 1 1 0 4 2 2 0 0 1 0-4z",
    "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21",
  ],
  puzzle: [fill("M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.23 8.77c.24-.24.581-.353.917-.303.515.077.877.528 1.073 1.01a2.5 2.5 0 1 0 3.259-3.259c-.482-.196-.933-.558-1.01-1.073-.05-.336.062-.676.303-.917l1.525-1.525A2.402 2.402 0 0 1 12 1.998c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.968a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z")],
  phone: [
    fill("M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"),
    "M12 18h.01",
  ],
  key: [
    "m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4",
    "m21 2-9.6 9.6",
    fill("M7.5 10a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z"),
  ],
  tag: [
    fill("M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"),
    "M7.5 7.5h.01",
  ],
};

// Solid glyphs for the storefront: one flat shape in currentColor, no outline. Holes
// (placket, ribbon, lens) are cut with evenodd; `line` parts (handles, cords) are thin
// strokes in the same colour.
// `shift` moves a glyph whose drawing is off-centre (e.g. the mug, whose handle sticks
// out to the right and whose body sits low) back to the middle of the 24×24 box, so it
// sits centred in the round category buttons.
type Solid = {
  fill: string[];
  line?: string[];
  lineWidth?: number;
  shift?: [number, number];
};

const SOLID: Record<CategoryIconKey, Solid> = {
  all: {
    fill: [
      "M4.5 3h5A1.5 1.5 0 0 1 11 4.5v5A1.5 1.5 0 0 1 9.5 11h-5A1.5 1.5 0 0 1 3 9.5v-5A1.5 1.5 0 0 1 4.5 3Z",
      "M14.5 3h5A1.5 1.5 0 0 1 21 4.5v5a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 13 9.5v-5A1.5 1.5 0 0 1 14.5 3Z",
      "M4.5 13h5a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 9.5 21h-5A1.5 1.5 0 0 1 3 19.5v-5A1.5 1.5 0 0 1 4.5 13Z",
      "M14.5 13h5a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5h-5a1.5 1.5 0 0 1-1.5-1.5v-5a1.5 1.5 0 0 1 1.5-1.5Z",
    ],
  },
  tshirt: {
    fill: ["M8.5 3 3 5.6 1.6 10.4l3.3 1.2.9-2V21h12.4V9.6l.9 2 3.3-1.2L21 5.6 15.5 3c-.6 1.6-1.9 2.5-3.5 2.5S9.1 4.6 8.5 3Z"],
  },
  sweatshirt: {
    fill: ["M8.8 2.8 4.6 4.6 1.8 16.6l3 .9 2-6.6V21h10.4V10.9l2 6.6 3-.9-2.8-12-4.2-1.8c-.4 1.7-1.7 2.8-3.2 2.8s-2.8-1.1-3.2-2.8Z"],
  },
  polo: {
    fill: [
      "M8.5 3 3 5.6 1.6 10.4l3.3 1.2.9-2V21h12.4V9.6l.9 2 3.3-1.2L21 5.6 15.5 3 12 6.6Zm2.9 4.8v3.4h1.2V7.8Z",
      "M8.6 2.4 10.2 1.6 12 4.4l1.8-2.8 1.6.8L12 6.1Z",
    ],
    // The collar points raise the drawing to y 1.6–21.
    shift: [0, 0.7],
  },
  mug: {
    fill: ["M3.5 7h13v10a4 4 0 0 1-4 4h-5a4 4 0 0 1-4-4Z"],
    line: ["M16.5 9.5h1.3a2.75 2.75 0 0 1 0 5.5h-1.3"],
    lineWidth: 2,
    // Drawing spans x 3.5–21.6, y 7–21; the heavy body sits left of the thin handle,
    // so the optical centre is nudged right of the geometric one.
    shift: [0.5, -2],
  },
  pillow: {
    fill: ["M3.5 4.5c3 1.4 14 1.4 17 0-1.4 3-1.4 12 0 15-3-1.4-14-1.4-17 0 1.4-3 1.4-12 0-15Z"],
  },
  bag: {
    fill: ["M4 7.5h16L19 21H5Z"],
    line: ["M8.5 7.5V6a3.5 3.5 0 0 1 7 0v1.5"],
    lineWidth: 1.8,
  },
  tote: {
    fill: ["M3.5 9.5h17l-1 11.5h-15Z"],
    line: ["M8.2 9.5V7.2a3.8 3.8 0 0 1 7.6 0v2.3"],
    lineWidth: 1.6,
  },
  gymbag: {
    fill: ["M7.2 8.2h9.6L19.4 21H4.6Z"],
    line: [
      "M12 7.6C10.4 3.2 6.6 3 6.2 6S5.4 15 4.6 21",
      "M12 7.6c1.6-4.4 5.4-4.6 5.8-1.6s.8 9 1.6 15",
    ],
  },
  gift: {
    fill: [
      "M3 7.5h18v2.8H3Z",
      "M4 11.3h16V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Zm7.2 0v9.7h1.6v-9.7Z",
    ],
    line: ["M12 7.5C11 4.5 7 3.5 7 6s3 1.5 5 1.5 5 1 5-1.5-4-1.5-5 1.5"],
    lineWidth: 1.6,
  },
  image: {
    fill: [
      "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm4 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM5 18.5h14l-4.5-5.5-3 3.5-2-2Z",
    ],
  },
  puzzle: {
    fill: ["M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.23 8.77c.24-.24.581-.353.917-.303.515.077.877.528 1.073 1.01a2.5 2.5 0 1 0 3.259-3.259c-.482-.196-.933-.558-1.01-1.073-.05-.336.062-.676.303-.917l1.525-1.525A2.402 2.402 0 0 1 12 1.998c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.968a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z"],
  },
  phone: {
    fill: ["M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm4 15.5V19h2v-1.5Z"],
  },
  key: {
    fill: ["M7.5 10a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Zm0 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"],
    line: ["m11.4 11.6 9.6-9.6", "m15.5 7.5 2.5 2.5", "m18.5 4.5 2 2"],
    lineWidth: 2,
  },
  tag: {
    fill: [
      "M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42zM7.5 6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z",
    ],
  },
};

interface Props {
  icon: CategoryIconKey;
  className?: string;
  // "line" (default): outline drawing, used in the admin icon picker.
  // "solid": flat glyph without outline, used on the storefront.
  variant?: "line" | "solid";
}

export default function CategoryIcon({ icon, className, variant = "line" }: Props) {
  if (variant === "solid") {
    const glyph = SOLID[icon];
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        className={className}
        aria-hidden="true"
      >
        <g transform={glyph.shift ? `translate(${glyph.shift.join(" ")})` : undefined}>
          {glyph.fill.map((d) => (
            <path key={d} d={d} fill="currentColor" fillRule="evenodd" />
          ))}
          {glyph.line?.map((d) => (
            <path
              key={d}
              d={d}
              fill="none"
              stroke="currentColor"
              strokeWidth={glyph.lineWidth ?? 1.4}
              strokeLinecap="round"
            />
          ))}
        </g>
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {PATHS[icon].map((shape) =>
        typeof shape === "string" ? (
          <path key={shape} d={shape} />
        ) : (
          <path
            key={shape.d}
            d={shape.d}
            style={{ fill: "var(--icon-fill, none)" }}
          />
        ),
      )}
    </svg>
  );
}
