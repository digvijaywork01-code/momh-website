'use client'

/**
 * EditorialSplitBlock — 60/40 split section with image one side and content
 * the other. Handles all the editorial sections of the MOMH landing page
 * (About, Craftsmanship, Architecture, Events, Collection, Gallery, Craft).
 *
 * Layout variants:
 *  - imagePosition: image on left or right (content goes opposite)
 *  - iconPosition: decorative icon at top of content column, aligned L/C/R
 *  - backgroundColor: ivory | cream | black | emerald | maroon
 *
 * Entrance animation: when the section first enters the viewport, the
 * image slowly zooms out from 1.08x while content elements (icon, eyebrow,
 * headline, body, featured line, CTA) cascade up from below in a staggered
 * timeline. Plays once per visit; under prefers-reduced-motion all elements
 * render in their final state with no animation.
 */

import React, { useEffect, useRef } from 'react'
import Link from 'next/link'
import { gsap } from 'gsap'

import type { EditorialSplitBlock as EditorialSplitBlockProps, Page, Post } from '@/payload-types'

import { Media } from '@/components/Media'
import RichText from '@/components/RichText'
import { EditorialCta } from '@/components/EditorialCta'
import { ExpandableText } from '@/components/ExpandableText'
import { useHeaderTheme } from '@/providers/HeaderTheme'
import { accentLastWord, accentRule } from '@/utilities/accentLastWord'
import { useNoScrollAnimations } from '@/utilities/useNoScrollAnimations'
import { isCtaTargetLive } from '@/utilities/validRoutes'
import { cn } from '@/utilities/ui'

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

type BgKey = NonNullable<EditorialSplitBlockProps['backgroundColor']>

const bgClass: Record<BgKey, string> = {
  ivory: 'bg-ivory text-ink',
  cream: 'bg-cream text-ink',
  black: 'bg-black text-offwhite',
  emerald: 'bg-emerald text-offwhite',
  maroon: 'bg-maroon text-offwhite',
  navy: 'bg-navy text-offwhite',
}

const isDarkBg = (bg: BgKey): boolean =>
  bg === 'black' || bg === 'emerald' || bg === 'maroon' || bg === 'navy'

/** Icon horizontal alignment within the content column. STACKED layouts
 *  always use `justify-start` (left) so the icon reads naturally above the
 *  left-aligned text stack. In the SIDE-BY-SIDE layout it applies the
 *  editor's chosen position at the `sbs:` breakpoint — the SAME breakpoint
 *  that right-aligns the content (sbs:items-end) — so the icon tracks the
 *  text alignment. (Was `lg:`, which left the icon stuck on the left at
 *  720–1023px side-by-side viewports like the Surface Duo landscape, where
 *  the content is already right-aligned.) */
const iconAlignClass: Record<'left' | 'center' | 'right', string> = {
  left: 'justify-start sbs:justify-start',
  center: 'justify-start sbs:justify-center',
  right: 'justify-start sbs:justify-end',
}

type TopSpacingKey = NonNullable<EditorialSplitBlockProps['topSpacing']>
type BottomSpacingKey = NonNullable<EditorialSplitBlockProps['bottomSpacing']>

/** Top-spacing variants — render a white gap above the section.
 *  `none` keeps the home-page edge-to-edge layout; `sm`/`md`/`lg`
 *  open up air between stacked panels (e.g. the 3 panels on the
 *  /thank-you confirmation page). */
const topSpacingClass: Record<TopSpacingKey, string> = {
  none: '',
  sm: 'mt-6',
  md: 'mt-10',
  lg: 'mt-16',
}

/** Bottom-spacing variants — same scale as `topSpacingClass`. Use
 *  on the LAST panel before the footer so the page doesn't slam
 *  straight into the global chrome. */
const bottomSpacingClass: Record<BottomSpacingKey, string> = {
  none: '',
  sm: 'mb-6',
  md: 'mb-10',
  lg: 'mb-16',
}

/** Phones (<768): the clear space above and below a panel's text, 48px.
 *  The panel hugs its content there (see the section), so this padding is
 *  the whole gap: from the photo to the first line, and from the last line
 *  to the next photo or colour. Below, 46px: the last line (Read More, a
 *  link) carries about 2px of its own line box under the letters. */
// Phones, stacked layout only. Every phone rule in this file carries two
// variants: under 768 AND not `sbs` (tailwind.config: 640+ wide, landscape,
// 480+ tall). From 640 a landscape window already shows the panel side by
// side, and these rules would break that layout (a phone turned sideways
// on a Surface Duo, a small browser window). Tailwind drops media queries
// written with commas, so the two conditions are stacked; it nests them.
const PHONE_TEXT_GAP = '[@media(max-width:767px)]:[@media_not_all_and_(min-width:640px)_and_(orientation:landscape)_and_(min-height:480px)]:!flex-none [@media(max-width:767px)]:[@media_not_all_and_(min-width:640px)_and_(orientation:landscape)_and_(min-height:480px)]:!pt-12 [@media(max-width:767px)]:[@media_not_all_and_(min-width:640px)_and_(orientation:landscape)_and_(min-height:480px)]:!pb-[46px]'

/** Portrait tablets (768 up, portrait: the stacked layout), full-screen
 *  panels only (default variant). The panel is one screen and the home page
 *  snaps a screen at a time, so text taller than the room under the 60svh
 *  photo ran off the bottom and could never be scrolled to. The panel's
 *  inner box is now exactly one screen and the photo gives way first: it
 *  starts at 60svh (as before, so panels that fit are unchanged) and shrinks,
 *  never below 40svh, until the text fits. The photo stays object-cover. */
// Written out in full (no `${}`): Tailwind only builds classes it can read
// whole in the source.
const TABLET_FIT_WRAP = '[@media(min-width:768px)_and_(orientation:portrait)]:h-svh'
const TABLET_FIT_PHOTO =
  '[@media(min-width:768px)_and_(orientation:portrait)]:!h-auto [@media(min-width:768px)_and_(orientation:portrait)]:!shrink [@media(min-width:768px)_and_(orientation:portrait)]:basis-[60svh] [@media(min-width:768px)_and_(orientation:portrait)]:max-h-[60svh] [@media(min-width:768px)_and_(orientation:portrait)]:min-h-[40svh]'

/** Portrait tablets (768 up, portrait: the stacked layout), cream panels
 *  only (evenTextGap), the same treatment as the phones above: the panel
 *  hugs its photo + text, and the letters sit in one even gap, var(--tg)
 *  (set on the section), under the photo and above whatever follows. Before,
 *  the text had 32px above it but 32px + two 3vw section paddings (+ the next
 *  heading's line box) below, about 39 vs 120 ink px at 820 wide. */
// Written out in full (no `${}`): Tailwind only builds classes it can read
// whole in the source.
const TABLET_TEXT_GAP = '[@media(min-width:768px)_and_(orientation:portrait)]:!flex-none [@media(min-width:768px)_and_(orientation:portrait)]:!pt-[var(--tg)] [@media(min-width:768px)_and_(orientation:portrait)]:!pb-[calc(var(--tg)-2px)]'

const resolveLinkHref = (
  link: EditorialSplitBlockProps['ctaLink'] | undefined | null,
): string | null => {
  if (!link) return null
  if (link.type === 'custom') return link.url || null
  if (link.type === 'reference' && link.reference) {
    const { relationTo, value } = link.reference
    if (typeof value === 'object' && value && 'slug' in value) {
      const slug = (value as Page | Post).slug
      if (!slug) return null
      return relationTo === 'pages' ? `/${slug}` : `/${relationTo}/${slug}`
    }
  }
  return null
}

export const EditorialSplitBlock: React.FC<
  EditorialSplitBlockProps & {
    /** Render variant, forwarded by RenderBlocks (NOT a CMS field — no
     *  schema). 'fifty-justified' = the About-page PDF spec: image and
     *  text columns exactly 50/50, ~6.77vw text padding (130px at the
     *  1920 artboard), body justified with the last line snapping to
     *  the outer edge, content stack vertically centred. Default
     *  (undefined) renders every other page byte-identically. */
    variant?: 'fifty-justified' | 'editorial-band'
  }
> = ({
  image,
  imagePosition = 'right',
  backgroundColor = 'ivory',
  topSpacing = 'none',
  bottomSpacing = 'none',
  icon,
  iconPosition = 'left',
  eyebrow,
  headline,
  body,
  featuredLine,
  ctaLabel,
  ctaArrowPosition,
  ctaStyle,
  ctaLink,
  contactEmail,
  headingPosition = 'with-text',
  imageStyle = 'bleed',
  variant,
}) => {
  const fifty = variant === 'fifty-justified'
  // 'editorial-band' — the Founder's Vision page. Short bands separated by
  // white rather than full-viewport panels: 50/50 columns, image at its own
  // aspect (never cropped), text vertically centred, Cormorant capitals over
  // a maroon rule, body justified at the PDF's 30px. A band with NO headline
  // is the pull-quote treatment: text centred in its half.
  const band = variant === 'editorial-band'
  // The Art & Craftsmanship PDF puts the section heading above the IMAGE
  // column on some bands and above the TEXT column on others, varying block
  // to block on one page — so it is a CMS field, not a page-level variant.
  const headingOverImage = band && headingPosition === 'with-image'
  // The Architecture PDF floats both band images clear of the page edge
  // (image spans 7.5->47.3vw / 52.7->92.5vw; text padded ~7.6vw in its
  // half). Only meaningful on the band layout; default keeps the bleed.
  const insetImage = band && imageStyle === 'inset'
  // Cream panels (About's fifty-justified, the bands) get the phone 48px text
  // gap (PHONE_TEXT_GAP). The full-screen colour panels (home, Museum
  // Guidelines, Thank You) keep one panel per phone screen instead, and fill
  // it with as much body text as fits (see the ExpandableText below).
  const evenTextGap = band || fifty
  // The content stack, whose auto top margin is a full-screen panel's spare
  // room on phones (ExpandableText fills it).
  const stackRef = useRef<HTMLDivElement | null>(null)
  const { setHeaderTheme } = useHeaderTheme()
  // On inner pages that opt out of scroll-driven motion (NO_ANIM_PATHS),
  // skip the entrance cascade entirely. Otherwise the gsap.set below
  // pins all content to opacity 0 and waits for ScrollTrigger to fire,
  // which silently never happens on snap-free pages — visitors see
  // empty coloured panels with no headline / body / CTA.
  const noScrollAnim = useNoScrollAnimations()
  const sectionRef = useRef<HTMLDivElement | null>(null)
  // Per-element refs so each piece of the content column can be animated
  // with its own delay/distance on the entrance timeline.
  const imageWrapRef = useRef<HTMLDivElement | null>(null)
  const iconRef = useRef<HTMLDivElement | null>(null)
  // Mobile uses a SEPARATE inline icon (lg:hidden, smaller, stacked
  // above the eyebrow). It needs its own ref so the entrance cascade
  // animates the mobile icon too — without this, the desktop iconRef
  // animates an `hidden` element on mobile and the visible mobile
  // icon never gets the y/opacity reveal.
  const mobileIconRef = useRef<HTMLImageElement | null>(null)
  const eyebrowRef = useRef<HTMLParagraphElement | null>(null)
  const headlineRef = useRef<HTMLDivElement | null>(null)
  // `bodyWrapRef` is the outer wrapper that contains the entire body
  // ExpandableText (clamp/scroll cage + Read More button). Animating
  // this outer wrapper guarantees the whole body block, including
  // the mobile Read More toggle and the optional featured line, gets
  // the same y/opacity reveal as the rest of the cascade.
  const bodyWrapRef = useRef<HTMLDivElement | null>(null)
  const ctaRef = useRef<HTMLDivElement | null>(null)

  const bg = (backgroundColor || 'ivory') as BgKey
  const dark = isDarkBg(bg)

  // Set header theme based on this section's background when it enters viewport.
  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setHeaderTheme(dark ? 'dark' : 'light')
          }
        })
      },
      { threshold: 0.3 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [dark, setHeaderTheme])

  // Staggered entrance timeline — fires once when the section enters
  // the viewport. Image zooms gently out from 1.08 (slow backdrop)
  // while content elements cascade up from below in sequence:
  // icon → eyebrow → headline → body → featuredLine → CTA. Pairs
  // with the smooth section-snap transition so each block "delivers"
  // its content with intent rather than appearing all at once.
  useEffect(() => {
    if (prefersReducedMotion()) return
    // On NO_ANIM pages, skip the entrance cascade so content renders
    // at its natural opacity. Without this guard, `gsap.set(opacity: 0)`
    // below pins everything hidden and ScrollTrigger never fires on
    // snap-free pages.
    if (noScrollAnim) return
    const section = sectionRef.current
    if (!section) return

    // Initial hidden state — set immediately so first-paint shows the
    // pre-animation state, not a flash of fully-visible content before
    // ScrollTrigger fires.
    const contentEls = [
      iconRef.current,
      mobileIconRef.current,
      eyebrowRef.current,
      headlineRef.current,
      bodyWrapRef.current,
      ctaRef.current,
    ].filter((el): el is NonNullable<typeof el> => Boolean(el))
    gsap.set(contentEls, { y: 40, opacity: 0 })
    // Scale the inner <img>, NOT the wrapper. Scaling the wrapper makes
    // its painted area extend beyond its layout box, which bleeds into
    // the previous section's viewport from below (the wrapper's
    // overflow-hidden clips children but not the wrapper's own scale-
    // expanded paint area). Scaling the img keeps the bleed contained
    // because the wrapper still clips its child overflow.
    const innerImg = imageWrapRef.current?.querySelector('img') as HTMLImageElement | null
    if (innerImg) {
      gsap.set(innerImg, { scale: 1.08 })
    }
    if (imageWrapRef.current) {
      gsap.set(imageWrapRef.current, { opacity: 0.85 })
    }

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        // Fire once the section is comfortably within the viewport so
        // the user sees the entrance, not the pre-state.
        start: 'top 70%',
        // `play reset play reset` replays the cascade every time the
        // section enters the viewport — including when scrolling back
        // UP from below. The `reset` on leave fires while the section
        // is fully out of view (above or below the viewport), so the
        // jump-to-hidden state is invisible to the user. The next
        // entry plays a fresh animation:
        //   onEnter        (scroll down into section): play
        //   onLeave        (scroll down past section): reset to start
        //   onEnterBack    (scroll up into section):   play
        //   onLeaveBack    (scroll up past section):   reset to start
        toggleActions: 'play reset play reset',
      },
    })

    // Image starts immediately — img scales back to 1.0 inside its
    // overflow-hidden wrapper while the wrapper itself fades to full
    // opacity. Splitting these onto two targets keeps the scale-from-
    // 1.08 effect contained (no bleed into adjacent sections).
    if (innerImg) {
      tl.to(
        innerImg,
        { scale: 1, duration: 1.6, ease: 'power2.out' },
        0,
      )
    }
    if (imageWrapRef.current) {
      tl.to(
        imageWrapRef.current,
        { opacity: 1, duration: 1.6, ease: 'power2.out' },
        0,
      )
    }
    // Content cascade — each element delayed 0.12s from the previous,
    // 0.9s duration with a snappy power3.out (entrance-y feel).
    tl.to(
      contentEls,
      {
        y: 0,
        opacity: 1,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.12,
      },
      0.25,
    )

    return () => {
      tl.scrollTrigger?.kill()
      tl.kill()
    }
  }, [noScrollAnim])

  const ctaHref = resolveLinkHref(ctaLink)

  // The image column's WIDTH is computed from `section height × image
  // natural aspect`. That keeps the image at full block height with no
  // crop and no L/R gap inside the column — the content column flexes
  // to fill whatever horizontal space remains. Below `lg`, the layout
  // stacks vertically and the image takes full width naturally.
  const imageFirst = imagePosition === 'left'
  const imgObj = typeof image === 'object' && image ? image : null
  const imgW = imgObj?.width ?? 1
  const imgH = imgObj?.height ?? 1
  const imageAspect = `${imgW} / ${imgH}`

  // Mobile description line-clamp — adaptive to image height.
  // Below lg, the image stacks ABOVE the content and inherits the
  // section's full width. Its height = viewport-width ÷ aspect-ratio.
  // For landscape shots (aspect ≥ 1) the image is short enough that
  // the full content stack (icon + eyebrow + headline + 3-line body
  // + CTA) still fits the single-viewport `min-h-svh` section.
  // For SQUARE / PORTRAIT images (aspect < 1) the image consumes
  // half-or-more of the viewport, so a 3-line body overflows past
  // the fold — drop to 2 lines to reclaim ~27px and keep the whole
  // block visible in one screen. Desktop (lg+) is unaffected because
  // ExpandableText is a no-op above the breakpoint.
  const mobileBodyLineClamp = imgW / imgH < 1 ? 2 : 3

  return (
    <section
      ref={sectionRef}
      className={cn(
        // Both mobile and desktop: pin section to exactly one
        // viewport-height so only the current block is visible on
        // screen at a time (the next block sits cleanly below the
        // fold, never peeks). Mobile sizing tweaks below (image
        // capped at 30vh, body line-clamped, tight padding) ensure
        // the content stack actually fits in that one viewport
        // without cropping.
        // Mobile + ALL PORTRAIT viewports (incl. iPad Pro 12.9" @ 1024×1366) +
        // short LANDSCAPE phones (<480px tall): min-h-svh — STACKED, image on
        // top, content below.
        // TALL LANDSCAPE (`sbs` = ≥640px AND landscape AND ≥480px tall — from the
        // Surface Duo single screen @ 720×540 up through every iPad / Surface
        // Pro / desktop): h-screen, so the side-by-side split's columns fill the
        // viewport. `sbs` requires landscape, so any PORTRAIT (incl. the 12.9")
        // STAYS stacked; short landscape phones do too (<480px tall).
        // fifty-justified: on MOBILE the panel hugs its content (image +
        // text) instead of stretching to a full viewport — the stretched
        // leftover read as huge vertical padding around the text. The
        // side-by-side (sbs) keeps the full-screen panel.
        // editorial-band: short bands separated by white, never a
        // full-viewport panel — the PDF's whole rhythm. Vertical air is
        // proportional (vw) so it tracks the artboard at any width.
        band
          ? 'w-full py-[3vw]'
          : fifty
            ? 'w-full sbs:h-screen'
            : 'w-full min-h-svh sbs:h-screen',
        bgClass[bg],
        // Phones (<768), cream panels (evenTextGap): the panel hugs its
        // photo + text, so the text sits in an even 48px gap (PHONE_TEXT_GAP).
        evenTextGap && '[@media(max-width:767px)]:[@media_not_all_and_(min-width:640px)_and_(orientation:landscape)_and_(min-height:480px)]:!min-h-0',
        // Portrait tablets, cream panels: the same even gap (TABLET_TEXT_GAP),
        // 64px. The rules below mirror the phone ones one for one, except
        // that a page intro after the panel keeps its own even spacing.
        evenTextGap && 'even-text-gap [--tg:64px] [@media(min-width:768px)_and_(orientation:portrait)]:!min-h-0 [@media(min-width:768px)_and_(orientation:portrait)]:[&+section:not(.section-intro)]:!pt-0 [@media(min-width:768px)_and_(orientation:portrait)]:[&+section:not(.editorial-split):not(.section-intro):not(:has(img))]:!-mt-[6px]',
        band && '[@media(min-width:768px)_and_(orientation:portrait)]:!pb-0 [@media(min-width:768px)_and_(orientation:portrait)]:[.editorial-split+&]:!pt-0',
        headingOverImage && '[@media(min-width:768px)_and_(orientation:portrait)]:[.editorial-split+&]:!-mt-[6px]',
        // `editorial-split` names the block (no styles of its own). A band's
        // 3vw padding would add to that gap on phones: none below the text,
        // and none above the photo when another panel ends right above it.
        'editorial-split',
        band &&
          '[@media(max-width:767px)]:[@media_not_all_and_(min-width:640px)_and_(orientation:landscape)_and_(min-height:480px)]:!pb-0 [@media(max-width:767px)]:[@media_not_all_and_(min-width:640px)_and_(orientation:landscape)_and_(min-height:480px)]:[.editorial-split+&]:!pt-0',
        // The block after a panel (a photo slider, a page intro) adds no top
        // padding of its own on phones; the panel's gap below is the space.
        evenTextGap && '[@media(max-width:767px)]:[@media_not_all_and_(min-width:640px)_and_(orientation:landscape)_and_(min-height:480px)]:[&+section]:!pt-0',
        // ...and when that block opens with a heading rather than a photo
        // (a page intro, or a band whose heading sits over its photo), it
        // moves up the ~6px its first line box leaves above the letters.
        evenTextGap &&
          '[@media(max-width:767px)]:[@media_not_all_and_(min-width:640px)_and_(orientation:landscape)_and_(min-height:480px)]:[&+section:not(.editorial-split):not(:has(img))]:!-mt-[6px]',
        headingOverImage && '[@media(max-width:767px)]:[@media_not_all_and_(min-width:640px)_and_(orientation:landscape)_and_(min-height:480px)]:[.editorial-split+&]:!-mt-[6px]',
        topSpacingClass[topSpacing as TopSpacingKey],
        bottomSpacingClass[bottomSpacing as BottomSpacingKey],
      )}
      data-theme={dark ? 'dark' : 'light'}
      data-snap-section
      aria-label={typeof eyebrow === 'string' ? eyebrow : undefined}
    >
      <div
        className={cn(
          'flex flex-col sbs:flex-row',
          // fifty-justified: the inner wrapper also drops the mobile
          // viewport-height floor (it would re-stretch the panel the
          // section-level fix just released); sbs keeps it.
          // editorial-band: no floor at any breakpoint — the band is only
          // as tall as the taller of its two columns.
          band ? '' : fifty ? 'sbs:min-h-svh' : 'min-h-svh',
          !band && !fifty && TABLET_FIT_WRAP,
          evenTextGap && '[@media(max-width:767px)]:[@media_not_all_and_(min-width:640px)_and_(orientation:landscape)_and_(min-height:480px)]:!min-h-0',
          evenTextGap && '[@media(min-width:768px)_and_(orientation:portrait)]:!min-h-0',
        )}
      >
        {/* Image column — height matches section, width = height × image
            aspect-ratio. On lg+ the column sits beside the content column;
            below lg it sits above with full width.

            When `headingPosition` is 'with-image' the section heading and its
            maroon rule are rendered at the TOP of this column instead of the
            text column, which is how the Art & Craftsmanship PDF lays out its
            Trade and Making bands. The wrapper below is a plain flex column so
            the image keeps its own aspect-driven box underneath. */}
        {(() => {
          const imageColumn = (
        <div
          ref={imageWrapRef}
          className={cn(
            // Mobile: cap image at 45vh so the icon + eyebrow +
            // headline + clamped body + Read More + CTA all fit in
            // the remaining ~55vh, keeping the whole section to
            // exactly one viewport. Without this cap, portrait/square
            // images (aspect < 1) push the content stack past the
            // fold and the block ends up 110-127vh tall on small
            // phones like iPhone SE — the visible "blocks
            // overflowing 100vh" complaint. `object-cover` on the
            // <img> (already set below) crops the image cleanly
            // top-and-bottom to fit the 45vh box; the natural
            // aspect-ratio inline style is overridden by the explicit
            // h-[45svh] at this breakpoint.
            // lg+: full-viewport height per the editorial 60/40 split,
            // unchanged.
            // STACKED (portrait tablets + short landscape phones): phones (<md)
            // keep the 40svh image; PORTRAIT tablets get md:h-[60svh] — a taller
            // strip above the bottom-aligned content.
            // SIDE-BY-SIDE (`sbs` = tall landscape, incl. Surface Duo 720×540):
            // the image fills the column height (sbs:!h-screen — `!` so it beats
            // md:h-[60svh] in the 768–1023 landscape band) and is width-CAPPED at
            // 55vw, so square/wide images can't balloon to 60–80% and crush the
            // content column. The cap holds through the 12.9" (1366×1024) and
            // Surface Pro 7 (1368×912) landscapes.
            // Desktop (`wide`: ≥1280 AND aspect ≥151/100): aspect-based width
            // (wide:!w-auto) — `!` beats the cap regardless of CSS source order.
            // fifty-justified (About PDF): the image half is EXACTLY 50vw
            // regardless of natural aspect — the designer crops to the
            // half via object-cover, so the aspect-based width logic is
            // bypassed entirely.
            band
              ? // Exactly half the page; height follows the image's own
                // aspect via the inline aspectRatio below, so the photo is
                // shown whole — never cropped — at any viewport. When a
                // wrapper owns the half-width (heading-over-image, or the
                // inset treatment), the box just fills it.
                headingOverImage || insetImage
                ? 'relative shrink-0 w-full sbs:!h-auto'
                : 'relative shrink-0 w-full sbs:!w-1/2 sbs:!h-auto'
              : fifty
                ? 'relative shrink-0 w-full sbs:!w-1/2 h-[40svh] md:h-[60svh] sbs:!h-screen'
                : 'relative shrink-0 w-full sbs:w-[55vw] wide:!w-auto h-[40svh] md:h-[60svh] sbs:!h-screen',
            !band && !fifty && TABLET_FIT_PHOTO,
            // overflow:hidden contains the 1.08 scale during entrance so
            // the image doesn't bleed past the column edge.
            'overflow-hidden',
            // Order lives on the wrapper when there is one.
            headingOverImage || insetImage
              ? ''
              : imageFirst
                ? 'order-1'
                : 'order-1 sbs:order-2',
          )}
          style={fifty ? undefined : { aspectRatio: imageAspect }}
        >
          {imgObj && (
            <Media
              fill
              // `loading="eager"` so the image decodes at initial page
              // render, not when the section enters viewport. Lazy
              // decoding of a ~1920×1890 hero image blocks the main
              // thread for 30-60ms during scroll, exactly when the
              // section is ~80% visible (lazy load triggers there).
              // Eager loading shifts that cost to the initial page
              // load — every subsequent snap-scroll runs on already-
              // decoded textures with no main-thread blocks.
              loading="eager"
              imgClassName="absolute inset-0 w-full h-full object-cover"
              resource={imgObj}
            />
          )}
        </div>
          )
          // A wrapper exists only when something owns the column beyond the
          // bare image: the heading-over-image case, or the Architecture
          // inset. Returning the column bare otherwise keeps the DOM
          // byte-identical on every page that uses neither option — an
          // earlier `display: contents` wrapper added a stray node (with
          // inert order classes) to every editorial split on the site.
          if (!headingOverImage && !insetImage) return imageColumn
          return (
            <div
              className={cn(
                'flex flex-col shrink-0 w-full sbs:w-1/2',
                'px-8 md:px-16',
                // with-image: padding on the OUTER side only (heading and
                // image share the column, so they share its inset — Trade
                // map starts at 6.0%, Making image ends at 94.5%).
                // inset: measured margins from the Architecture PDF —
                // 7.5vw outer, 2.7vw inner; image lands at 39.8vw.
                insetImage
                  ? imageFirst
                    ? 'order-1 sbs:!pl-[7.5vw] sbs:!pr-[2.7vw]'
                    : 'order-1 sbs:order-2 sbs:!pr-[7.5vw] sbs:!pl-[2.7vw]'
                  : imageFirst
                    ? 'order-1 sbs:!pr-0 sbs:!pl-[5.5vw]'
                    : 'order-1 sbs:order-2 sbs:!pl-0 sbs:!pr-[5.5vw]',
              )}
            >
              {/* The heading lives in this column ONLY for the
                  heading-over-image bands; the inset wrapper exists purely
                  for geometry, and its heading renders in the text column
                  as usual (rendering here too duplicated it). */}
              {headingOverImage && headline && (
                <div className={cn('mb-6', imageFirst ? '' : 'sbs:text-right')}>
                  <div className={cn('section-caps text-[1.4rem] md:text-[1.7rem] sbs:text-[2.08vw] leading-tight mb-4 [&_em]:text-brand-red [&_i]:text-brand-red', accentRule(bg))}>
                    <RichText data={accentLastWord(headline)} enableGutter={false} enableProse={false} />
                  </div>
                  {/* Spacer where the maroon rule was; the rule is now drawn
                      under the last word (the em's bottom border above). */}
                  <div className="h-px" aria-hidden="true" />
                </div>
              )}
              {insetImage ? (
                // Centre the floated image vertically against a taller text
                // column. Wrapped ONLY in the inset case so the
                // heading-over-image bands (Art & Craftsmanship) keep their
                // exact shipped DOM.
                <div className="my-auto">{imageColumn}</div>
              ) : (
                imageColumn
              )}
            </div>
          )
        })()}

        {/* Content column — fills whatever horizontal space remains.
            DESKTOP: text aligns AWAY from the image (image-left → text
            on the right, image-right → text on the left).
            MOBILE: image stacks ABOVE content, so the desktop "away
            from the image" rule no longer applies — text reads more
            naturally LEFT-aligned in both orientations. The `lg:`
            prefix gates the right-alignment to desktop only. */}
        <div
          className={cn(
            // Mobile: tighter vertical padding (py-8) so the
            // content stack fits in one viewport view alongside
            // the capped 35vh image. lg+: original generous padding
            // for the editorial 60/40 spec.
            // fifty-justified: PDF text padding is 130px on the 1920
            // artboard = 6.77vw, applied inside the 50vw text half.
            band
              ? insetImage
                ? 'flex-1 flex flex-col px-8 md:px-16 sbs:!px-[7.6vw] py-8 sbs:!py-[3vw]'
                : 'flex-1 flex flex-col px-8 md:px-16 sbs:!px-[4.2vw] py-8 sbs:!py-[3vw]'
              : fifty
                ? 'flex-1 flex flex-col px-8 md:px-16 sbs:!px-[6.77vw] py-8 sbs:py-20'
                : 'flex-1 flex flex-col px-8 md:px-16 sbs:!px-24 py-8 sbs:py-20',
            evenTextGap && PHONE_TEXT_GAP,
            evenTextGap && TABLET_TEXT_GAP,
            // Mobile: always left-aligned. Desktop: alignment depends
            // on whether the image sits on the left or right of the
            // editorial split.
            'order-2 text-left items-start',
            imageFirst
              ? 'sbs:text-right sbs:items-end'
              : 'sbs:order-1 sbs:text-left sbs:items-start',
          )}
        >
          {/* Decorative icon — pinned to top, left/center/right per
              iconPosition. DESKTOP ONLY (hidden below lg). On mobile
              the icon sits inside the content stack just above the
              eyebrow instead, where it reads as a delicate section
              marker introducing the column rather than a floating
              ornament at the top of the column. */}
          {icon && typeof icon === 'object' && icon.url && (
            <div
              ref={iconRef}
              className={cn(
                // Desktop ornament — only in LANDSCAPE ≥1024. At ≥1024 PORTRAIT
                // (12.9") it stays hidden and the inline mobile icon shows
                // instead, matching the stacked smaller-tablet layout.
                'hidden sbs:flex w-full',
                iconAlignClass[iconPosition || 'left'],
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={icon.url}
                alt={icon.alt || ''}
                className="w-14 h-14 md:w-16 md:h-16 lg:w-[72px] lg:h-[72px] object-contain"
              />
            </div>
          )}

          {/* Content stack — pushed to bottom of the column, aligned to outer edge.
              All sizes locked to the PDF spec via fluid clamps (see tokens.css). */}
          {/* `mt-auto` bottom-anchors the content stack at EVERY breakpoint —
              phone (image dominant, text low), tablet, and desktop all share
              the same low-content editorial rhythm. (An earlier tablet-only
              `md:mt-0` top-align was reverted per design review: the default
              bottom alignment reads better in the side-by-side.) */}
          <div
            ref={stackRef}
            className={cn(
              // fifty-justified: `my-auto` centres the stack vertically in
              // the panel (PDF shows centred, not bottom-anchored) and the
              // width cap moves to the PDF's 700px text measure.
              band
                ? 'my-auto sbs:max-w-[760px] w-full'
                : fifty
                  ? 'my-auto sbs:max-w-[700px] w-full'
                  : 'mt-auto max-w-2xl w-full',
              imageFirst ? 'sbs:ml-auto' : '',
              // Phones: no leftover to anchor in, and the last line keeps no
              // margin of its own, so the gap below is PHONE_TEXT_GAP alone.
              evenTextGap && '[@media(max-width:767px)]:[@media_not_all_and_(min-width:640px)_and_(orientation:landscape)_and_(min-height:480px)]:!my-0 [@media(max-width:767px)]:[@media_not_all_and_(min-width:640px)_and_(orientation:landscape)_and_(min-height:480px)]:[&>*:last-child]:!mb-0',
              // A first line of text starts below its own line box (Cormorant
              // and Gill Sans leave about 6px above the letters, the 32px
              // display heading 4px), so it moves up by that much and the
              // letters, not the line box, sit 48px under the photo.
              evenTextGap &&
                '[@media(max-width:767px)]:[@media_not_all_and_(min-width:640px)_and_(orientation:landscape)_and_(min-height:480px)]:[&>:first-child:not(img)]:!-mt-[6px] [@media(max-width:767px)]:[@media_not_all_and_(min-width:640px)_and_(orientation:landscape)_and_(min-height:480px)]:[&>.editorial-display:first-child]:!-mt-[4px]',
              // Portrait tablets: the same, measured at the tablet type sizes.
              evenTextGap &&
                '[@media(min-width:768px)_and_(orientation:portrait)]:!my-0 [@media(min-width:768px)_and_(orientation:portrait)]:[&>*:last-child]:!mb-0 [@media(min-width:768px)_and_(orientation:portrait)]:[&>:first-child:not(img)]:!-mt-[6px]',
            )}
          >
            {/* Mobile-only icon — sits directly above the eyebrow.
                Smaller than the desktop icon (32px vs 56-72px) so it
                reads as a subtle marker rather than a dominant
                ornament inside the compact mobile content stack. */}
            {icon && typeof icon === 'object' && icon.url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                ref={mobileIconRef}
                src={icon.url}
                alt={icon.alt || ''}
                className="sbs:hidden w-8 h-8 object-contain mb-3"
              />
            )}

            {eyebrow && (
              <p
                ref={eyebrowRef}
                className="font-script italic text-eyebrow opacity-90 mb-3"
              >
                {eyebrow}
              </p>
            )}

            {/* `headline` is optional (the pull-quote band is body-only), so
                everything here is gated on it being present. On an
                editorial-band with headingPosition 'with-image' the heading is
                rendered over the image column instead (see below), so it is
                suppressed here. */}
            {headline && !headingOverImage && (
              <div
                ref={headlineRef}
                className={cn(
                  band
                    ? // PDF: 40px on a 1921 artboard = 2.08vw, Cormorant
                      // capitals, typed in the case the design wants.
                      'section-caps text-[1.4rem] md:text-[1.7rem] sbs:text-[2.08vw] leading-tight mb-4'
                    : 'editorial-display text-display mb-6',
                  // The maroon rule under the last word (the em's bottom border).
                  accentRule(bg),
                  // Only the last word is italic (accentLastWord), in red on
                  // every band colour.
                  '[&_em]:text-brand-red [&_i]:text-brand-red',
                )}
              >
                <RichText
                  data={accentLastWord(headline)}
                  enableGutter={false}
                  enableProse={false}
                />
              </div>
            )}

            {/* Spacer where the maroon hairline under each band heading used
                to be (the PDF drew it at 8.6vw, tucked to the text edge). The
                line now underlines the heading's last word instead (the em's
                bottom border); this keeps the spacing below unchanged. */}
            {band && headline && !headingOverImage && (
              <div className="h-px mb-6" aria-hidden="true" />
            )}

            {/* Body + optional featured line wrapped together inside
                one ExpandableText so the mobile Read More toggle
                hides BOTH (the featured line — e.g. "Upcoming: An
                Era of Enamel at MOMH, September 7, 2025" — used to
                stay visible because it was rendered as a separate
                sibling). Wrapping them as one block means the clamp
                truncates across both; expanding shows the whole
                paragraph + featured line together. Desktop (lg+) is
                unchanged: ExpandableText is a no-op above the
                breakpoint, so both lines render in full. */}
            <div
              ref={bodyWrapRef}
              className={cn(
                'mb-6',
                // fifty-justified: body justified at every breakpoint
                // (PDF spec — full lines flush both edges); on the
                // side-by-side the LAST line snaps to the outer edge
                // (right-flush when the image is on the left), matching
                // the PDF's line endings. Width follows the stack's
                // 700px measure instead of max-w-xl.
                band
                  ? cn(
                      'max-w-none text-justify',
                      // A band with no headline is the pull-quote: the PDF
                      // centres its last line rather than flushing it to an
                      // edge. Headed bands flush to the outer edge like the
                      // About page's splits.
                      !headline
                        ? '[text-align-last:center]'
                        : imageFirst
                          ? 'sbs:[text-align-last:right]'
                          : 'sbs:[text-align-last:left]',
                    )
                  : fifty
                    ? cn(
                        'max-w-none text-justify',
                        imageFirst
                          ? 'sbs:[text-align-last:right]'
                          : 'sbs:[text-align-last:left]',
                      )
                    : 'max-w-xl',
                // Push to outer edge on the side-by-side (image-left layout) —
                // mobile + ALL portrait (incl. 12.9") stack left-aligned.
                imageFirst ? 'sbs:ml-auto' : '',
              )}
            >
              <ExpandableText
                mobileLineClamp={mobileBodyLineClamp}
                // Full-screen panels: the body fills the panel's spare room on
                // phones, and Read More shows only when it does not all fit.
                fillSpaceRef={evenTextGap ? undefined : stackRef}
              >
                <div className={cn('font-body', band ? 'text-hero-body' : 'text-body')}>
                  <RichText
                    data={body}
                    enableGutter={false}
                    enableProse={false}
                  />
                </div>
                {featuredLine && (
                  <div
                    className={cn(
                      'font-body mt-4',
                      // On a band the featured line is the attribution
                      // ("SUNITA SHEKHAWAT · MUSEUM DIRECTOR & FOUNDER") —
                      // capitals, tracked, never justified.
                      band
                        ? cn(
                            'text-hero-body uppercase',
                            // Never justified, and never inheriting the body's
                            // text-align-last (which would fling this single
                            // line to the far edge). Tracks the column's own
                            // alignment instead of assuming a side.
                            '!text-left [text-align-last:auto]',
                            imageFirst ? 'sbs:!text-right' : 'sbs:!text-left',
                          )
                        : 'text-body',
                    )}
                  >
                    <RichText
                      data={featuredLine}
                      enableGutter={false}
                      enableProse={false}
                    />
                  </div>
                )}
              </ExpandableText>
            </div>

            {/* CTA — three visual styles supported:
                  - 'arrow'      (default, home-page editorial pattern): italic Cormorant + red-circle arrow
                  - 'filled-red': solid brand-red rectangular button (Museum Guidelines "Book An Appointment")
                  - 'outlined':   transparent border-only rectangular button
                The arrow style stays default so existing home-page
                blocks render unchanged.

                `isCtaTargetLive(ctaHref)` auto-hides buttons whose internal
                target doesn't exist yet (e.g. /about, /architecture,
                /collections were seeded but never built — they 404). The
                CTA data stays in the CMS; the button just doesn't render
                until the page exists. External links + same-page anchors
                always render. See src/utilities/validRoutes.ts. */}
            {ctaLabel && ctaHref && isCtaTargetLive(ctaHref) && (
              <div ref={ctaRef}>
                {(!ctaStyle || ctaStyle === 'arrow') && (
                  <EditorialCta
                    label={ctaLabel}
                    href={ctaHref}
                    arrowPosition={ctaArrowPosition || 'right'}
                    newTab={Boolean(ctaLink?.newTab)}
                    className={dark ? 'text-offwhite' : 'text-ink'}
                  />
                )}
                {(ctaStyle === 'filled-red' || ctaStyle === 'outlined') && (
                  <Link
                    href={ctaHref}
                    {...(ctaLink?.newTab
                      ? { rel: 'noopener noreferrer' as const, target: '_blank' as const }
                      : {})}
                    className={cn(
                      // Mobile: smaller padding + allow wrap so long CTA
                      // labels (e.g. "Book Your Personal Consultation")
                      // don't push the button past the 375px viewport.
                      // lg+: original padding + nowrap (plenty of room
                      // on desktop, single-line CTA is intentional).
                      'inline-flex items-center justify-center px-6 py-3 lg:px-8 font-body uppercase text-center max-w-full lg:whitespace-nowrap',
                      'text-sm md:text-base tracking-wider transition-colors duration-200',
                      ctaStyle === 'filled-red'
                        ? 'bg-brand-red text-white border border-brand-red hover:bg-brand-red/90'
                        : dark
                          ? 'border border-offwhite/60 text-offwhite hover:bg-offwhite hover:text-ink'
                          : 'border border-warm-gray/60 text-warm-gray hover:bg-warm-gray hover:text-cream',
                    )}
                    style={{ fontWeight: 400, letterSpacing: '0.08em' }}
                  >
                    {ctaLabel}
                  </Link>
                )}
              </div>
            )}

            {/* Optional contact email — renders below the CTA. Used
                for the "Have a Question?" panel on Museum Guidelines
                where the panel has no clickable CTA, just an address. */}
            {contactEmail && (
              <p className="mt-4 font-body text-body opacity-95">
                <span className="font-medium italic">Email:</span>{' '}
                <a
                  href={`mailto:${contactEmail}`}
                  className="underline underline-offset-4 hover:opacity-100"
                >
                  {contactEmail}
                </a>
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export default EditorialSplitBlock
