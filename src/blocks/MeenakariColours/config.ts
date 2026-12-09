import type {
  ArrayFieldValidation,
  Block,
  CheckboxFieldValidation,
  Field,
  PayloadRequest,
  TextareaFieldValidation,
  TextFieldSingleValidation,
  UploadFieldSingleValidation,
  Where,
} from "payload";
import { array, text, textarea, upload } from "payload/shared";

/*
 * Meenakari Colours: the hero chooser plus one chapter per enamel colour.
 * Used ONLY on the Page with slug MEENAKARI_PAGE_SLUG ("colours-story"); it
 * renders the H1. The heading validator refuses any other page, so the block
 * cannot go live anywhere else by accident.
 *
 * Chapter shape (14 Oct, from the designer's Artboard 2, designs-original/a2.png,
 * measured in research/design-spec-from-artboards.md): a fixed editorial layout
 * with named image slots and three display lines, not a free gallery. Every
 * image is a plain single upload (one column, one FK and one index per family).
 * Nothing in this block uses the *_rels tables.
 *
 * Only what the artboards draw has a field (21 Oct, second review): no intro,
 * no hint lines, no buttons. Each can come back as an ADD COLUMN in all 5 families
 * once the designer places it (D7, D12, D13), as the upright phone opener pair
 * (finishedPhone, sketchPhone) did on 29 Oct.
 * motes and glowHex drive the motion layer (built 23 Oct; values wait on D9); both are
 * off or empty by default, and empty means "not shown". washHex is saved and validated,
 * but nothing reads it: the click transition uses fixed gem colours (24 Oct).
 *
 * Built on sunitashekhawat.com and moved to the MOMH site on 27 Nov 2026. Registered on
 * Pages only (collections/Pages), so it has 2 table families: pages_blocks_meenakari_colours
 * and its _pages_v mirror (Pages have drafts), each with a _chapters table. A change to a data
 * field, its type, `required`, `defaultValue`, or a wrapping named group needs a migration from
 * `pnpm payload migrate:create` (CLAUDE.md: generated, then proved by a whole-chain replay).
 *
 * No selects, so no enums (21 Oct): the ground and the lettering colour are hex
 * text fields, because a select's options can never grow later without an
 * ALTER TYPE. Prefer text fields here.
 * Length rule if a select is ever added: Payload throws above 63 at boot (the
 * whole site stops), and a named group adds its own name to the enum prefix.
 * Snake_case name limits for a NEW select:
 *   - top level of `chapters`: at most 15 characters
 *     (prefix enum__pages_v_blocks_meenakari_colours_chapters_ is 48);
 *   - top level of the block: at most 24 (prefix 39).
 * A new array inside `chapters` gets the table _pages_v_blocks_meenakari_colours_chapters_<name>,
 * so its snake_case name may be at most 20 characters. Never rename `chapters`.
 *
 * Wrapper rule: chapter sections are `collapsible`, never a named `group`.
 * A named group would prefix every column (layout_bleed_line ...) and move
 * siblingData down a level, so the "when live" checks would never fire.
 */

// The one Page this block may live on (the /colours-story route).
export const MEENAKARI_PAGE_SLUG = "colours-story";

const HEX_RE = /^#[0-9A-F]{6}$/;
// Glow only: an optional alpha pair sets the glow strength per colour (normal blend, see plan 6.8).
const GLOW_RE = /^#[0-9A-F]{6}(?:[0-9A-F]{2})?$/;
const ANCHOR_RE = /^[a-z0-9-]+$/;
// Ids the page renders itself; a chapter anchor must not reuse them.
const RESERVED_ANCHORS = new Set(["colours"]);
const EMOJI_RE = /\p{Extended_Pictographic}/u;
const LIVE_MSG = "Required before this chapter goes live.";
// Lettering against its ground. Stricter than WCAG's 3:1 for text this large, so it
// also holds if the phone design sets the lines smaller. Code only, no migration.
const MIN_CONTRAST = 4.5;

// Fixed image slots of the designed chapter (a2), in CSS px at 1440 (design spec 4.2).
// The page never crops, so each upload must already have its slot's shape.
const SLOTS = {
  bleed: { ratio: 1440 / 1080, shape: "4:3 landscape (1440 x 1080 on desktop)" },
  portrait: { ratio: 460 / 690, shape: "2:3 portrait (460 x 690 on desktop)" },
  square: { ratio: 1, shape: "square (372.75 x 372.75 on desktop)" },
  large: { ratio: 828.5 / 930.25, shape: "about 8:9 portrait (828.5 x 930.25 on desktop)" },
} as const;
// 0.5%: every supplied file passes once its 1 px edge (and c11's 12 empty columns) is
// trimmed; an untrimmed c11 (1503 x 1491, +0.8%) is refused. Code only, no migration.
const RATIO_TOLERANCE = 0.005;

const isEmpty = (v: unknown): boolean =>
  v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);

const wordCount = (s: string): number => s.trim().split(/\s+/).filter(Boolean).length;

type Row = { live?: boolean | null; backgroundHex?: string | null };
type BlockShape = {
  chapters?: { anchor?: string | null; live?: boolean | null }[] | null;
};
type Dims = { width?: number | null; height?: number | null } | null;

// WCAG relative luminance and contrast ratio of two #RRGGBB colours.
const luminance = (hex: string): number => {
  const lin = (i: number): number => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(1) + 0.7152 * lin(3) + 0.0722 * lin(5);
};
const contrast = (a: string, b: string): number => {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

// Returns an error string when the chapter row is live and the value is empty.
const liveGap = (value: unknown, siblingData: unknown): string | null =>
  (siblingData as Row | undefined)?.live && isEmpty(value) ? LIVE_MSG : null;

// Headings and display lines: under 8 words, no emoji.
const headingRule = (value: unknown): string | null => {
  if (typeof value !== "string" || value === "") return null;
  if (wordCount(value) > 7) return "Keep it under 8 words.";
  if (EMOJI_RE.test(value)) return "No emojis.";
  return null;
};

const twoLinesRule = (value: unknown): string | null =>
  typeof value === "string" && value.split(/\r?\n/).filter((l) => l.trim() !== "").length > 2
    ? "Two lines at most, as drawn."
    : null;

const MEDIA_IMAGE: Where = { mimeType: { contains: "image" } };

const idOf = (v: unknown): number | string | undefined =>
  typeof v === "number" || typeof v === "string" ? v : ((v as { id?: number | string } | null)?.id ?? undefined);
const dimsOf = async (id: number | string, req: PayloadRequest): Promise<Dims> =>
  (await req.payload.findByID({ collection: "media", id, depth: 0, req, disableErrors: true })) as Dims;

// Typed validators. Each runs Payload's own check last, so `required`,
// maxRows and upload filterOptions keep working.
const liveText: TextFieldSingleValidation = (value, args) =>
  liveGap(value, args.siblingData) ?? text(value, args);
const liveLine: TextFieldSingleValidation = (value, args) =>
  liveGap(value, args.siblingData) ?? headingRule(value) ?? text(value, args);
const livePairLine: TextareaFieldValidation = (value, args) =>
  liveGap(value, args.siblingData) ?? headingRule(value) ?? twoLinesRule(value) ?? textarea(value, args);
const liveUpload: UploadFieldSingleValidation = (value, args) =>
  liveGap(value, args.siblingData) ?? upload(value, args);
// A slot image: required when live, and the slot's shape (checked on save, not on every keystroke).
const slotRule =
  (slot: keyof typeof SLOTS): UploadFieldSingleValidation =>
  async (value, args) => {
    const gap = liveGap(value, args.siblingData);
    if (gap) return gap;
    const id = idOf(value);
    if (args.event !== "onChange" && id !== undefined && args.req?.payload) {
      const m = await dimsOf(id, args.req);
      const { ratio, shape } = SLOTS[slot];
      if (m?.width && m?.height && Math.abs(m.width / m.height / ratio - 1) > RATIO_TOLERANCE) {
        return `This slot is ${shape}. The page never crops, so upload an image of that shape.`;
      }
    }
    return upload(value, args);
  };
// The opener (a4) fills the first screen's height at its own shape (SketchToFire), so any
// landscape picture from 4:3 to 21:9 fits it (user, 24 Oct: a 16:9 version of a4). A window
// narrower than the picture's shape cuts both sides. Code only, no migration.
const OPENER_RATIOS = { min: 4 / 3, max: 21 / 9 };
const finishedSlot: UploadFieldSingleValidation = async (value, args) => {
  const gap = liveGap(value, args.siblingData);
  if (gap) return gap;
  const id = idOf(value);
  if (args.event !== "onChange" && id !== undefined && args.req?.payload) {
    const m = await dimsOf(id, args.req);
    const r = m?.width && m?.height ? m.width / m.height : null;
    if (r !== null && (r < OPENER_RATIOS.min * (1 - RATIO_TOLERANCE) || r > OPENER_RATIOS.max * (1 + RATIO_TOLERANCE))) {
      return "This slot is a landscape picture, from 4:3 (1440 x 1080) to 21:9 (2520 x 1080). Upload an image of that shape.";
    }
  }
  return upload(value, args);
};
// The opener (a4), and the far end of the sketch-to-fire pair: same pixel size as the sketch.
// This proves SIZE only, not registration (a3 and a4 pass it, yet are 32 px out). The pair
// is checked by a 50% overlay before upload (plan 3.4).
const finishedRule: UploadFieldSingleValidation = async (value, args) => {
  const slot = await finishedSlot(value, args);
  if (slot !== true) return slot;
  const a = idOf((args.siblingData as { sketchImage?: unknown } | undefined)?.sketchImage);
  const b = idOf(value);
  if (args.event !== "onChange" && a !== undefined && b !== undefined && args.req?.payload) {
    const [s, f] = await Promise.all([dimsOf(a, args.req), dimsOf(b, args.req)]);
    if (s?.width !== f?.width || s?.height !== f?.height) {
      return "Sketch and finished images must be the same pixel size.";
    }
  }
  return true;
};
// The upright phone picture. A phone shows it across the screen's width with upside-down
// copies above and below (SketchToFire PHONE_MIRROR), and its plain plaster is only about a
// sixth of its height, so a picture much wider than 9:16 repeats the jewellery in the copies.
// 941 x 1672 is 0.563. Checked even when not live, as the sketch pair's size is. Code only.
const PHONE_RATIOS = { min: 0.5, max: 0.6 };
const finishedPhoneRule: UploadFieldSingleValidation = async (value, args) => {
  const id = idOf(value);
  if (args.event !== "onChange" && id !== undefined && args.req?.payload) {
    const m = await dimsOf(id, args.req);
    const r = m?.width && m?.height ? m.width / m.height : null;
    if (r !== null && (r < PHONE_RATIOS.min || r > PHONE_RATIOS.max)) {
      return "This slot is an upright picture, about 9:16 (width / height from 0.5 to 0.6), e.g. 941 x 1672.";
    }
  }
  return upload(value, args);
};
// The phone drawing floods in over the phone picture (OpenerReveal), mapped across its box, so
// the same pixel size. On a live chapter the pair goes together: toViewModel shows a half pair
// as the cover opener, and only the sketch mounts the drawing at all. A chapter that is not live
// can be saved half-finished. Size only, not registration, as finishedRule. Code only.
const sketchPhoneRule: UploadFieldSingleValidation = async (value, args) => {
  const row = args.siblingData as { live?: boolean | null; sketchImage?: unknown; finishedPhone?: unknown } | undefined;
  const a = idOf(row?.finishedPhone);
  const b = idOf(value);
  if (row?.live) {
    const sketch = idOf(row.sketchImage);
    if (b === undefined && a !== undefined && sketch !== undefined) return "Needed: this chapter has a Sketch Image and a Finished Phone.";
    if (b !== undefined && a === undefined) return "Needs a Finished Phone too.";
    if (b !== undefined && sketch === undefined) return "Needs a Sketch Image too: without it phones never show this drawing.";
  }
  if (args.event !== "onChange" && a !== undefined && b !== undefined && args.req?.payload) {
    const [f, s] = await Promise.all([dimsOf(a, args.req), dimsOf(b, args.req)]);
    if (f?.width !== s?.width || f?.height !== s?.height) {
      return "Finished Phone and Sketch Phone must be the same pixel size.";
    }
  }
  return upload(value, args);
};
// Ground: a measured hex, needed when live.
const groundHexRule: TextFieldSingleValidation = (value, args) => {
  if (typeof value === "string" && value !== "" && !HEX_RE.test(value)) return "Use #RRGGBB in capitals.";
  return liveGap(value, args.siblingData) ?? text(value, args);
};
// Lettering: a measured hex, needed when live, and readable on the chapter ground.
const inkHexRule: TextFieldSingleValidation = (value, args) => {
  if (typeof value === "string" && value !== "" && !HEX_RE.test(value)) return "Use #RRGGBB in capitals.";
  const gap = liveGap(value, args.siblingData);
  if (gap) return gap;
  const ground = (args.siblingData as Row | undefined)?.backgroundHex;
  if (typeof value === "string" && HEX_RE.test(value) && typeof ground === "string" && HEX_RE.test(ground)) {
    const ratio = contrast(value, ground);
    if (ratio < MIN_CONTRAST) {
      return `Only ${ratio.toFixed(2)}:1 against the ground. It must reach ${MIN_CONTRAST}:1.`;
    }
  }
  return text(value, args);
};
// Wash: optional, saved and validated, but nothing reads it (the click transition uses fixed
// gem colours); whether to keep it is pending the user. Glow: optional, empty means no glow.
const washHexRule: TextFieldSingleValidation = (value, args) =>
  typeof value === "string" && value !== "" && !HEX_RE.test(value) ? "Use #RRGGBB in capitals." : text(value, args);
const glowHexRule: TextFieldSingleValidation = (value, args) =>
  typeof value === "string" && value !== "" && !GLOW_RE.test(value)
    ? "Use #RRGGBB, or #RRGGBBAA to set the glow strength, in capitals."
    : text(value, args);
const anchorRule: TextFieldSingleValidation = (value, args) => {
  if (typeof value === "string" && value !== "") {
    if (!ANCHOR_RE.test(value)) return "Use lowercase letters, digits and hyphens only.";
    if (RESERVED_ANCHORS.has(value)) return `"${value}" is used by the page itself.`;
    const rows = (args.blockData as BlockShape | undefined)?.chapters ?? [];
    if (rows.filter((r) => r?.anchor === value).length > 1) return "Each chapter needs its own anchor.";
  }
  return text(value, args);
};
const rightsRule: CheckboxFieldValidation = (value, args) =>
  (args.siblingData as Row | undefined)?.live && value !== true ? "Tick this before the chapter goes live." : true;
const headingField: TextFieldSingleValidation = (value, args) => {
  // `data` is the whole document (merged on save), so `slug` is the Page slug.
  const slug = (args.data as { slug?: unknown } | undefined)?.slug;
  if (args.collectionSlug !== "pages" || slug !== MEENAKARI_PAGE_SLUG) {
    return `This block is only for the Colour's Story page (Pages, slug "${MEENAKARI_PAGE_SLUG}").`;
  }
  return headingRule(value) ?? text(value, args);
};
const groundDesktopRule: UploadFieldSingleValidation = (value, args) =>
  isEmpty(value) ? "Add the desktop plaster image." : upload(value, args);
// The four plaques the design draws, in their places (layout1440 PLAQUES): plaque i is row i, and
// its place also picks its click transition (colourTransition GEM_BY_SLOT). Without a validate,
// Payload's own length check skips 0 rows on a field that is not required. Code only, no migration.
const CHAPTER_ANCHORS = ["ivory", "koon-e-kabouter", "emerald", "powder-blue"];
const chaptersRule: ArrayFieldValidation = (value, args) => {
  // The rows, or a row count (the admin form sends one when no rows are left; Payload's check takes both).
  const count = Array.isArray(value) ? value.length : Number(value) || 0;
  const inOrder =
    !Array.isArray(value) || CHAPTER_ANCHORS.every((a, i) => (value[i] as { anchor?: unknown } | undefined)?.anchor === a);
  return count === CHAPTER_ANCHORS.length && inOrder
    ? array(value, args)
    : `Exactly four rows, in this order: ${CHAPTER_ANCHORS.join(", ")}.`;
};

const image = (name: string, description: string, validate: UploadFieldSingleValidation): Field => ({
  name,
  type: "upload",
  relationTo: "media",
  filterOptions: MEDIA_IMAGE,
  admin: { description },
  validate,
});

const chapterFields: Field[] = [
  {
    type: "collapsible",
    label: "Identity",
    fields: [
      {
        type: "row",
        fields: [
          {
            name: "localName",
            type: "text",
            admin: {
              width: "50%",
              description: 'The colour\'s own name, e.g. "Koon-e-Kabouter". Plaque link name and hidden chapter heading; also shown under the plaque on hover and focus (place and type pending D12). Rendered with lang="hi-Latn".',
            },
            validate: liveText,
          },
          {
            name: "englishName",
            type: "text",
            admin: { width: "50%", description: 'What it means, e.g. "Pigeon’s red". Added to the plaque\'s link name.' },
            validate: liveText,
          },
        ],
      },
      {
        type: "row",
        fields: [
          {
            name: "anchor",
            type: "text",
            required: true,
            admin: {
              width: "50%",
              description: "The part after #, e.g. koon-e-kabouter. Lowercase, digits, hyphens. Never change it after launch.",
            },
            validate: anchorRule,
          },
          {
            name: "live",
            type: "checkbox",
            defaultValue: false,
            admin: { width: "50%", description: "Off: the chapter is not rendered and can be saved half-finished." },
          },
        ],
      },
    ],
  },
  {
    type: "collapsible",
    label: "Palette (from the designer's files only)",
    admin: { initCollapsed: true },
    fields: [
      {
        name: "designRef",
        type: "text",
        admin: { description: 'Where the hexes come from, e.g. "a2.png, red ground".' },
        validate: liveText,
      },
      {
        type: "row",
        fields: [
          {
            name: "backgroundHex",
            type: "text",
            admin: {
              width: "50%",
              placeholder: "#RRGGBB",
              description: "The chapter ground from section B down, as measured. Red chapter: #961720.",
            },
            validate: groundHexRule,
          },
          {
            name: "inkHex",
            type: "text",
            admin: {
              width: "50%",
              placeholder: "#RRGGBB",
              description: "All chapter lettering and the footer lockup, as measured. Red chapter: #FFFFFF. Must reach 4.5:1 on the ground.",
            },
            validate: inkHexRule,
          },
        ],
      },
      {
        type: "row",
        fields: [
          {
            name: "glowHex",
            type: "text",
            admin: {
              width: "50%",
              placeholder: "#RRGGBB or #RRGGBBAA",
              description: "Optional. Hover glow around the plaque; the alpha pair sets its strength. Values wait on the designer (D9). Empty: no glow.",
            },
            validate: glowHexRule,
          },
          {
            name: "washHex",
            type: "text",
            admin: {
              width: "50%",
              placeholder: "#RRGGBB",
              description: "Optional. Not used at the moment: the click transition uses fixed gemstone colours. Value waits on the designer (D9).",
            },
            validate: washHexRule,
          },
        ],
      },
    ],
  },
  {
    type: "collapsible",
    label: "Plaque (hero and every chapter footer)",
    admin: { initCollapsed: true },
    fields: [
      image(
        "plaqueImage",
        "A straight square, cut along the plaque's outer gold rim so the rim runs along all four edges with no background in the corners (about 900 x 900; shown at 232 x 232 on desktop). c14 is not usable: its left rim is cut.",
        liveUpload,
      ),
    ],
  },
  {
    type: "collapsible",
    label: "A. Opener (the finished piece, optional sketch)",
    admin: { initCollapsed: true },
    fields: [
      {
        name: "sketchImage",
        type: "upload",
        relationTo: "media",
        filterOptions: MEDIA_IMAGE,
        admin: {
          description: "Optional drawing of the piece by the designer (a3 for red). The chapter's photo-to-drawing effect needs it: the opener pins and the drawing comes in with the scroll, on phones too, and on laptops and desktops it also shows through the finished image where the pointer moves. Without it none of this runs, and Sketch Phone does not show either. With a drawing and no Finished Phone, phones show the finished image at the screen's height and cut off its sides; add Finished Phone to avoid that. Same pixel size as the finished image (checked on save) and registered with it, so it shows in place (check with a 50% overlay before upload).",
        },
      },
      image(
        "finishedImage",
        "The finished piece on plaster (a4). Any landscape picture from 4:3 to 21:9. It fills the screen's height, so on a window narrower than the picture's shape both sides are cut: keep the jewellery away from the outer edges. Same pixel size as the sketch when there is one (size only, not registration).",
        finishedRule,
      ),
      {
        name: "finishedPhone",
        type: "upload",
        relationTo: "media",
        filterOptions: MEDIA_IMAGE,
        admin: {
          description: "Optional. The finished piece for phones, upright (about 9:16, e.g. 941 x 1672; width / height from 0.5 to 0.6, checked on save), with plain plaster above and below the jewellery. Phones show it across the whole screen in place of the finished image; tablets, laptops and desktops keep the finished image.",
        },
        validate: finishedPhoneRule,
      },
      {
        name: "sketchPhone",
        type: "upload",
        relationTo: "media",
        filterOptions: MEDIA_IMAGE,
        admin: {
          description: "Optional. The drawing for phones: the same pixel size as the phone finished image (checked on save) and registered with it. On phones it floods in over the phone finished image as the page scrolls. Before the chapter goes live: it needs Finished Phone and Sketch Image, and a chapter with both of those needs it.",
        },
        validate: sketchPhoneRule,
      },
    ],
  },
  {
    type: "collapsible",
    label: "B to D. Chapter layout (as drawn in a2)",
    admin: { initCollapsed: true },
    fields: [
      image("bleedImage", "B. Full-width worn photo, 4:3, in the designer's crop. The page adds the fade into the ground.", slotRule("bleed")),
      {
        name: "bleedLine",
        type: "text",
        admin: { description: 'B. One line over the fade, e.g. "Koon-e-Kabouter, set alight." Type it in sentence case; the page sets the capitals.' },
        validate: liveLine,
      },
      image("portraitImage", "C. Portrait on the left, 2:3 (c10).", slotRule("portrait")),
      {
        name: "pairLine",
        type: "textarea",
        admin: { description: 'C. Beside the portrait, at most two lines. Press Enter at the break: "A garden," then "fired in red."' },
        validate: livePairLine,
      },
      image("squareImage", "C. Square close-up, lower right, 1:1 (c11).", slotRule("square")),
      image("largeImage", "D. Large portrait, about 8:9 (c12).", slotRule("large")),
      {
        name: "closingLine",
        type: "text",
        admin: { description: 'D. One line under the large portrait, e.g. "Pigeon’s red, in a garden of polki."' },
        validate: liveLine,
      },
    ],
  },
  {
    type: "collapsible",
    label: "Rights",
    admin: { initCollapsed: true },
    fields: [
      { name: "credits", type: "text", admin: { description: "Photographer, model, outfit." } },
      {
        name: "rightsCleared",
        type: "checkbox",
        defaultValue: false,
        label: "Model release and web licence are in place",
        validate: rightsRule,
      },
    ],
  },
];

export const MeenakariColoursBlock: Block = {
  slug: "meenakariColours",
  interfaceName: "MeenakariColoursBlock",
  labels: {
    singular: "Meenakari Colours (page only)",
    plural: "Meenakari Colours (page only)",
  },
  fields: [
    {
      name: "heading",
      type: "text",
      required: true,
      admin: { description: "The page H1. Under 8 words. Put this block first on the Colour's Story page (slug colours-story)." },
      validate: headingField,
    },
    {
      name: "groundDesktop",
      type: "upload",
      relationTo: "media",
      filterOptions: MEDIA_IMAGE,
      admin: {
        description: "Plaster without plaques, landscape, at least 2880 px wide. Used at every width until a 390 design says otherwise (D7).",
      },
      // Always needed, but checked here instead of `required`, so the column
      // stays nullable and the rule can change without a migration.
      validate: groundDesktopRule,
    },
    {
      type: "row",
      fields: [
        {
          name: "defaultAnchor",
          type: "text",
          admin: {
            width: "50%",
            description: "Not used. Leave empty. The page opens on the hero alone.",
          },
        },
        {
          name: "motes",
          type: "checkbox",
          // Off by default: no motes, no opener bokeh, no "Pause motion". The designer still signs them off (D9).
          defaultValue: false,
          label: "Floating motes (hero plaster, chapter grounds, opener bokeh)",
          admin: { width: "50%" },
        },
      ],
    },
    {
      name: "chapters",
      type: "array",
      labels: { singular: "Colour chapter", plural: "Colour chapters" },
      // The hero draws four plaques. Raising this is code only, but needs a drawn hero for more.
      maxRows: 4,
      admin: {
        initCollapsed: true,
        description: "Exactly four rows, always in this order by anchor: ivory, koon-e-kabouter, emerald, powder-blue (checked on save). Each row is one plaque and its place also sets the click transition, so rows cannot be added, deleted or dragged. A colour that is not ready keeps its row with Live off.",
      },
      validate: chaptersRule,
      fields: chapterFields,
    },
  ],
};
