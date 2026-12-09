import React from "react";
import PlaqueLink from "./PlaqueLink";
import type { PlaqueVM } from "./toViewModel";
import { DESIGN_WIDTH, PLAQUES, PLAQUE_ROW, TABLET_PLAQUE_SIZES, phoneRowUnit, vars } from "./layout1440";

/*
 * The four plaques, used by the hero and by every chapter footer: one set of links at
 * every width, so each plaque image loads once.
 * - From 1024: the measured row (spec 3 and 4.2 E), each plaque in its own rim box,
 *   at its measured gap and its measured top (dy). --mc-r is the section's design px.
 * - Below 1024 (interim, D7): the same row scaled to the screen, about 72 px a plaque
 *   at 390, centred. --mc-r is the phone unit.
 * - All four stored rows are drawn, live or not (23 Oct): a plaque whose chapter is not
 *   live is shown but is not a link (PlaqueLink), so nothing leads nowhere. At launch one
 *   is live. The block's save check requires exactly four stored rows in the design's
 *   order. Were fewer ever stored, the footers fall back to a centred row with a 37 px
 *   gap; the hero always takes COLUMN, which has no such fallback.
 */

type Props = {
  plaques: PlaqueVM[];
  /** Row top in design px, relative to the box that positions it (hero frame or footer box). */
  top: number;
  linked: boolean;
  current?: string;
  /**
   * Plaque size factor: 1 is the 232 grid (chapter footers). The hero draws its plaques a
   * little larger (user, 23 Oct: "increase the plaque size just a little bit"). The gaps
   * stay 37 and the row stays centred on the 1440 page; on phones the row keeps its width
   * cap, so a larger factor never makes the phone row overflow.
   */
  size?: number;
  /** Phones: a vertical column instead of the small row (the hero). */
  column?: boolean;
};

// The unit switches at lg: phone unit below, the section's design px from 1024 (but the phone unit on a
// touch screen held upright up to 1366, which has the phone design; layout1440).
const UNIT = "[--mc-r:var(--mc-rp)] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:[--mc-r:var(--mc-u)]";
// A tablet held upright (a touch screen 600 px or wider, up to 1366, with the phone design): the row
// grows past the phone's cap to the main screen's 150 px plaques there (675 px for the four), still
// inside the screen's side margins (owner, 1 Dec: "Make the plaque size bigger in ipad"; it was the
// phone's 72 px; the 675 is TABLET_ROW_MAX in layout1440, which sizes the images). Phones, a phone on its
// side and every mouse window keep the phone unit.
const TABLET_ROW = "[@media(min-width:600px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:[--mc-r:calc(min(100cqw_-_32px,675px)/var(--rw))]";
const DRAWN =
  `${UNIT} ${TABLET_ROW} relative mx-auto flex w-[calc(var(--rw)*var(--mc-r))] items-start ` +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:absolute lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:left-[calc(var(--rx)*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:top-[calc(var(--ry)*var(--mc-u))] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:mx-0 lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:h-[calc(var(--rh)*var(--mc-u))]";
const FALLBACK =
  `${UNIT} ${TABLET_ROW} relative mx-auto flex items-center justify-center gap-[calc(var(--rg)*var(--mc-r))] ` +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:absolute lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:inset-x-0 lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:top-[calc(var(--ry)*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:h-[calc(var(--rh)*var(--mc-u))]";
const ITEM =
  "shrink-0 ml-[calc(var(--pg)*var(--mc-r))] mt-[calc(var(--pdy)*var(--mc-r))] " +
  "w-[calc(var(--pw)*var(--mc-r))] h-[calc(var(--ph)*var(--mc-r))]";
// The hero on phones (user, 23 Oct: "in Cartier the gems are placed vertically"): one
// centred column, each plaque --mc-pside square (set by the hero to fit the screen
// height), 14 px apart. Each item's --mc-r is rescaled so the plaque's own effects
// (shadow, light, lift) keep their proportion to the bigger plaque. From 1024 the row.
const COLUMN =
  `${UNIT} relative mx-auto flex flex-col items-center gap-[14px] ` +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:absolute lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:left-[calc(var(--rx)*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:top-[calc(var(--ry)*var(--mc-u))] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:mx-0 lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:h-[calc(var(--rh)*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:w-[calc(var(--rw)*var(--mc-r))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:flex-row lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:items-start lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:gap-0";
const ITEM_COLUMN =
  "shrink-0 size-[var(--mc-pside)] [@media(max-width:1023.98px)]:[--mc-r:calc(var(--mc-pside)/var(--pw))] [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:[--mc-r:calc(var(--mc-pside)/var(--pw))] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:ml-[calc(var(--pg)*var(--mc-r))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:mt-[calc(var(--pdy)*var(--mc-r))] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:w-[calc(var(--pw)*var(--mc-r))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:h-[calc(var(--ph)*var(--mc-r))]";
const PHONE_COLUMN_SIZES = "150px";

export default function PlaqueRow({ plaques, top, linked, current, size = 1, column = false }: Props) {
  if (plaques.length === 0) return null;
  const drawn = plaques.length === PLAQUES.length;
  const rowW = size === 1 ? PLAQUE_ROW.w : PLAQUES.reduce((sum, p) => sum + p.w * size + p.gap, 0);
  const rowX = size === 1 ? PLAQUE_ROW.x : DESIGN_WIDTH / 2 - rowW / 2;
  return (
    <ul
      className={column ? COLUMN : drawn ? DRAWN : FALLBACK}
      style={{
        ...vars({ rx: rowX, ry: top, rw: rowW, rh: PLAQUE_ROW.h * size, rg: PLAQUE_ROW.fallbackGap }),
        ...(size === 1 ? {} : { "--mc-rp": phoneRowUnit(rowW) }),
      }}
    >
      {plaques.map((q) => {
        // Each plaque keeps its own rim box (its stored row), also in the fallback row.
        const p = PLAQUES[q.slot];
        return (
          <li
            key={q.slot}
            className={column ? ITEM_COLUMN : ITEM}
            style={vars({ pw: p.w * size, ph: p.h * size, pg: drawn ? p.gap : 0, pdy: drawn ? p.dy : 0 })}
          >
            <PlaqueLink
              plaque={q}
              width={p.w * size}
              linked={linked}
              current={q.anchor !== null && current === q.anchor}
              phoneSizes={column ? PHONE_COLUMN_SIZES : undefined}
              tabletSizes={column ? undefined : TABLET_PLAQUE_SIZES}
            />
          </li>
        );
      })}
    </ul>
  );
}
