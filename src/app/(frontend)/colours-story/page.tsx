import { notFound } from 'next/navigation'
import type { Metadata } from 'next'

import type {
  MeenakariColoursBlock as MeenakariColoursData,
  Page as PageType,
} from '@/payload-types'

import MeenakariColoursBlock from '@/blocks/MeenakariColours/Component'
import { PAGE_SLUG } from '@/components/meenakari/copy'
import { headerLinksScript } from '@/components/meenakari/headerLinks'
import PrePaintScript from '@/components/meenakari/PrePaintScript'
import { getCachedDocument } from '@/utilities/getDocument'
import { generateMeta } from '@/utilities/generateMeta'

/**
 * Published page only, as the other Payload-managed routes (/testimonials): getDocument reads
 * with access control off and no draft filter, so a page only ever saved as a draft would come
 * back too.
 */
const getPublishedPage = async (): Promise<PageType | undefined> => {
  let page: PageType | undefined
  try {
    page = (await getCachedDocument('pages', PAGE_SLUG, 2)()) as PageType | undefined
  } catch {
    page = undefined
  }
  return page?._status === 'published' ? page : undefined
}

const findBlock = (page: PageType | undefined): MeenakariColoursData | undefined =>
  page?.layout?.find((b): b is MeenakariColoursData => b.blockType === 'meenakariColours')

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedPage()
  return generateMeta({ doc: page ?? null, pageTitle: page?.title ?? "Colour's Story" })
}

/**
 * How this page scrolls. Its effects are all driven by the window's scroll and need position:
 * sticky to work (the pinned opener, the drawing and the red ink, the chapter reveals, the hash
 * links), as on sunitashekhawat.com where it was built. Site-wide rules stop that, so this wrapper
 * undoes them while it is in the document (:has); every other page keeps them.
 *  - Every width: <body> ends up overflow-x hidden (layout.tsx) and overflow auto (the header's
 *    MobileNav writes body.style.overflow = 'auto' whenever it is closed) while <html> is
 *    overflow-x: clip (globals.css), so body's overflow is not handed to the window and body is a
 *    scroll box of its own that never scrolls: a sticky element inside sticks to it, so never.
 *    Here body clips sideways and is visible up and down, so it is no scroll box. While MobileNav
 *    has it on 'hidden' (its menu open, full screen over the page) that is left alone.
 *  - Below 1024 wide: <html>, <body> and #scroll-container are locked to one screen and the
 *    container scrolls (globals.css). Here the three are unlocked, so the window scrolls as it
 *    does from 1024 up; html keeps its overflow-x: clip. html stays at its full height even while
 *    a lock holds it (the header's menu panel sets data-nav-lock and overflow hidden on it, the
 *    cookie settings overflow hidden): the lock stops the scrolling without moving the page.
 * The page is in NO_ANIM_PATHS too (useNoScrollAnimations), so the homepage's smooth scroll and
 * section snap never run here.
 */
const PAGE_CLASSES = [
  'colours-story-page',
  '[html:has(&)_body]:![overflow-x:clip]',
  '[html:has(&)_body:not([style*="overflow:_hidden"])]:![overflow-y:visible]',
  '[@media(max-width:1023px)]:[html:has(&)]:!h-auto [@media(max-width:1023px)]:[html:has(&)]:![overflow-x:clip]',
  '[@media(max-width:1023px)]:[html:has(&):not([data-nav-lock]):not([style*="overflow:_hidden"])]:![overflow-y:visible]',
  '[@media(max-width:1023px)]:[html:has(&)]:![overscroll-behavior:auto]',
  '[@media(max-width:1023px)]:[html:has(&)_body]:!static [@media(max-width:1023px)]:[html:has(&)_body]:!inset-auto',
  '[@media(max-width:1023px)]:[html:has(&)_body]:!h-auto [@media(max-width:1023px)]:[html:has(&)_body]:![overscroll-behavior:auto]',
  '[@media(max-width:1023px)]:[html:has(&)_#scroll-container]:!h-auto [@media(max-width:1023px)]:[html:has(&)_#scroll-container]:![overflow-y:visible]',
  '[@media(max-width:1023px)]:[html:has(&)_#scroll-container]:![overscroll-behavior:auto]',
  // iPhones held upright only (@supports: iOS alone has -webkit-touch-callout). From iOS 26 Safari floats
  // its bar over the page and shows the page down to the screen's own bottom edge: about 50px past 100lvh
  // and 90px past 100svh, measured on a video from an iPhone (user, 12 Dec: the footer under the plaques,
  // a red strip under the jewellery). --mc-under: how much further the opener goes there (SketchToFire),
  // and the colour film (colourTransition.ts onPage); --mc-hero-h: the plaques' screen (HeroChooser).
  // In a browser whose bars do not float (FloatingBar) the plaques' screen stays as it was; the rest is
  // under those bars, unseen. --mc-ground-h: the plaster's height, the same in both (HeroChooser).
  '[@supports(-webkit-touch-callout:none)]:[@media(max-width:599px)_and_(orientation:portrait)]:[html:has(&)]:[--mc-under:72px]',
  '[@supports(-webkit-touch-callout:none)]:[@media(max-width:599px)_and_(orientation:portrait)]:[html:has(&)]:[--mc-ground-h:calc(100lvh+72px)]',
  '[@supports(-webkit-touch-callout:none)]:[@media(max-width:599px)_and_(orientation:portrait)]:[html:has(&):not([data-mc-solid-bar])]:[--mc-hero-h:calc(100lvh+72px)]',
  // And at the page's end what shows under that bar, below the footer, is <html>'s own ground: the footer's
  // black, not white (the same video). The strip behind the clock: TopStrip.
  '[@supports(-webkit-touch-callout:none)]:[@media(max-width:599px)_and_(orientation:portrait)]:[html:has(&)]:bg-black',
].join(' ')

/**
 * /colours-story — The Colour's Story (Meenakari Colours block): a chooser of enamel colours and
 * one chapter per colour. The block renders the page's H1. PrePaintScript writes the script that
 * sets the page's <html> flags before the first paint on a full load of a chapter link
 * (headerLinks.ts) into the <head> of the server HTML.
 */
export default async function ColoursStoryPage() {
  const page = await getPublishedPage()
  const block = findBlock(page)
  if (!block) notFound()

  const script = headerLinksScript(block)

  return (
    <div className={PAGE_CLASSES}>
      {script && <PrePaintScript code={script} />}
      <MeenakariColoursBlock block={block} />
    </div>
  )
}

export const dynamic = 'force-static'
export const revalidate = 600
