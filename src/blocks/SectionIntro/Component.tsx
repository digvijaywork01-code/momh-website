'use client'

/**
 * SectionIntroBlock — centered editorial intro panel.
 *
 * Italic eyebrow + display headline + short body, all centered. Optional
 * hairline divider sits above the eyebrow (used on the "Plan Your Visit"
 * section to separate it from the haveli hero image above).
 *
 * Entrance cascade: eyebrow → headline → body, all fading up.
 */

import React, { useEffect, useRef } from 'react'
import Link from 'next/link'
import { gsap } from 'gsap'

import type {
  SectionIntroBlock as SectionIntroBlockProps,
  Page,
  Post,
} from '@/payload-types'

import RichText from '@/components/RichText'
import { EditorialCta } from '@/components/EditorialCta'
import { useHeaderTheme } from '@/providers/HeaderTheme'
import { accentLastWord, accentRule } from '@/utilities/accentLastWord'
import { richTextHasText } from '@/utilities/richTextHasText'
import { useNoScrollAnimations } from '@/utilities/useNoScrollAnimations'
import { cn } from '@/utilities/ui'

const resolveLinkHref = (link: SectionIntroBlockProps['ctaLink'] | null | undefined): string | null => {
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

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

type BgKey = NonNullable<SectionIntroBlockProps['backgroundColor']>

const bgClass: Record<BgKey, string> = {
  cream: 'bg-cream text-ink',
  ivory: 'bg-ivory text-ink',
  white: 'bg-white text-ink',
  black: 'bg-black text-offwhite',
  emerald: 'bg-emerald text-offwhite',
  maroon: 'bg-maroon text-offwhite',
}

// For text under the opening photo: the next block's top padding, when that
// block has the same background (it would read as part of this block's gap).
// A band of another colour keeps its padding: the gap ends at its edge. That
// includes ivory (#FFFEFA) after white: faint, but its edge shows.
const sameBgNextClass: Record<BgKey, string> = {
  cream: '[@media_screen]:[&+.bg-cream]:!pt-0',
  ivory: '[@media_screen]:[&+.bg-ivory]:!pt-0',
  white: '[@media_screen]:[&+.bg-white]:!pt-0',
  black: '[@media_screen]:[&+.bg-black]:!pt-0',
  emerald: '[@media_screen]:[&+.bg-emerald]:!pt-0',
  maroon: '[@media_screen]:[&+.bg-maroon]:!pt-0',
}

const isDarkBg = (bg: BgKey): boolean =>
  bg === 'black' || bg === 'emerald' || bg === 'maroon'

export const SectionIntroBlock: React.FC<
  SectionIntroBlockProps & {
    /** Render variant forwarded by RenderBlocks (NOT a CMS field).
     *  'appointment-page' = the Book An Appointment PDF intro, lg+ only:
     *  red Cormorant Light eyebrow, and heading / body scaled from the
     *  1920 artboard. Default (undefined) keeps every other intro
     *  untouched. */
    variant?: 'appointment-page'
    /** Set by RenderBlocks' introOnBanner (NOT a CMS field): this title
     *  block's eyebrow, title and first sentence are shown over the opening
     *  banner on screens at least 768px wide and 481px tall. On those this
     *  block shows only `bodyBelowBanner`, the rest of its text, and its
     *  buttons, or nothing when neither is there; on the others (phones,
     *  upright or sideways, and print) it renders whole, as before. */
    phoneOnly?: boolean
    bodyBelowBanner?: SectionIntroBlockProps['body'] | null
    /** The page puts the title on the banner on phones too (RenderBlocks'
     *  introOnBannerPhone): the parts above then hide on every screen, not
     *  only on the larger ones. Print still renders this block whole. */
    onPhoneBanner?: boolean
    /** Set by RenderBlocks (NOT a CMS field): this block comes right after
     *  the page's opening photo (an Image Banner or Info Hero). When all it
     *  shows there is running text (the rest of a title that sits on the
     *  photo, or a block with no eyebrow or heading), that text gets the same
     *  space above and below it on screens (see `underPhoto`). */
    afterOpeningPhoto?: boolean
  }
> = ({
  variant,
  phoneOnly = false,
  bodyBelowBanner = null,
  onPhoneBanner = false,
  afterOpeningPhoto = false,
  eyebrow,
  headline,
  body,
  backgroundColor = 'cream',
  showTopDivider = false,
  tightTop = false,
  tightBottom = false,
  headingStyle = 'display',
  bodyWidth = 'normal',
  ctaLabel,
  ctaStyle,
  ctaLink,
  cta2Label,
  cta2Style,
  cta2Link,
}) => {
  const { setHeaderTheme } = useHeaderTheme()
  const noScrollAnim = useNoScrollAnimations()
  const sectionRef = useRef<HTMLElement | null>(null)
  const dividerRef = useRef<HTMLDivElement | null>(null)
  const eyebrowRef = useRef<HTMLParagraphElement | null>(null)
  const headlineRef = useRef<HTMLDivElement | null>(null)
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const restRef = useRef<HTMLDivElement | null>(null)
  const ctaRef = useRef<HTMLDivElement | null>(null)

  const bg = (backgroundColor || 'cream') as BgKey
  const dark = isDarkBg(bg)
  const sectionCaps = headingStyle === 'section-caps'
  const showHeadline = richTextHasText(headline)
  // Book An Appointment PDF (1920 artboard). Every value below is that
  // artboard's px / 1920 as vw, from lg up; phones keep the default.
  const appointmentPage = variant === 'appointment-page'
  // Under a banner that carries the title, the parts shown there are hidden
  // here on the same windows (the query matches ImageBanner's overlay).
  const restBelow = phoneOnly && richTextHasText(bodyBelowBanner)
  const keepBelow = restBelow || !!ctaLabel || !!cta2Label
  // Portrait tablets: every intro with text of its own that shows there (not
  // the appointment page's, not a phone-only one the banner replaces) sits in
  // the even 64px gap.
  const tabletEven =
    !appointmentPage && (!phoneOnly || keepBelow) && (showHeadline || richTextHasText(body) || restBelow)
  // Running text right under the opening photo: the rest of a title that
  // sits on the photo on every screen (introOnBannerPhone, introOnHero), or a
  // block with no eyebrow or heading. On screens it gets the same space above
  // and below: 80px on phones, 112px from 768px (this block's usual top
  // padding), from the photo's edge to the first line and from the last line
  // to whatever follows. No top rule (it sat above the title) and no
  // title-sized 40vh minimum height. Print keeps the whole block as it was.
  const underPhoto =
    afterOpeningPhoto && (phoneOnly ? onPhoneBanner && keepBelow : !showHeadline && !eyebrow)
  const onBanner =
    phoneOnly && (onPhoneBanner ? '[@media_screen]:hidden' : '[@media_screen_and_(min-width:768px)_and_(min-height:481px)]:hidden')
  const bodyClass = cn(
    'font-body opacity-95',
    // The PDF sets the closing paragraph at 30px (= text-hero-body)
    // and justifies it, with the last line centred.
    sectionCaps ? 'text-hero-body text-justify [text-align-last:center]' : 'text-body',
    // PDF: Gill Sans Light 24/28.8, pure black, 755px measure.
    appointmentPage &&
      'lg:text-[length:max(1.125rem,1.25vw)] lg:leading-[1.2] lg:opacity-100 lg:mx-auto lg:max-w-[max(30rem,39.3vw)]',
  )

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

  useEffect(() => {
    if (prefersReducedMotion() || noScrollAnim) return
    const section = sectionRef.current
    if (!section) return

    const els = (
      [
        dividerRef.current,
        eyebrowRef.current,
        headlineRef.current,
        bodyRef.current,
        restRef.current,
        ctaRef.current,
      ] as (HTMLElement | null)[]
    ).filter((el): el is NonNullable<typeof el> => el !== null)
    if (els.length === 0) return

    gsap.set(els, { y: 30, opacity: 0 })

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: 'top 75%',
        toggleActions: 'play reset play reset',
      },
    })
    tl.to(els, { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out', stagger: 0.1 }, 0)

    return () => {
      tl.scrollTrigger?.kill()
      tl.kill()
    }
  }, [])

  return (
    <section
      ref={sectionRef}
      className={cn(
        // Top padding stays generous; bottom padding can be halved
        // via `tightBottom` so the intro doesn't leave a cavernous
        // gap before a form / info block whose own top padding
        // already provides the breathing room.
        'w-full px-6 md:px-12 flex flex-col items-center justify-center',
        phoneOnly && !keepBelow && onBanner,
        // `tightTop` also releases the 40vh minimum height — with the
        // min-height held, the padding cut would be swallowed by the
        // centring and the visual gap would barely move.
        tightTop ? 'min-h-0 pt-8 md:pt-12' : 'min-h-[40vh] pt-20 md:pt-28',
        tightBottom ? 'pb-8 md:pb-12' : 'pb-20 md:pb-28',
        // Under the photo (see `underPhoto`). Important, so that it also wins
        // over the routes' own rules for their first text block, and over the
        // tight / appointment-page paddings. The next block's top margin goes
        // (a flower divider's gap, a band's offset): the bottom padding is
        // the whole gap. When the next block has this block's background
        // (sameBgNextClass), or none of its own (the process carousel), its
        // own top padding goes too, or it would add to the gap unseen.
        underPhoto &&
          "[@media_screen]:!min-h-0 [@media_screen]:!pt-20 [@media_screen]:!pb-20 [@media_screen]:md:!pt-28 [@media_screen]:md:!pb-28 [@media_screen]:[&+*]:!mt-0 [@media_screen]:[&+section:not([class*='bg-'])]:!pt-0",
        // Phones, when a lotus divider follows: end like a Text Section
        // (32px) and give the divider back its own top margin, so it sits
        // in the same even 48px gap as every other phone divider instead
        // of 80px of padding with its margin removed.
        underPhoto &&
          '[@media_screen_and_(max-width:767px)]:[&:has(+.lotus-divider)]:!pb-8 [@media_screen_and_(max-width:767px)]:[&+.lotus-divider]:!mt-[max(0px,var(--divider-mt))]',
        underPhoto && sameBgNextClass[bg],
        // Portrait tablets (768 up, portrait), the standard intro (including
        // the one under the opening photo): 64px of empty space above and
        // below the letters, the site's one tablet text gap (cream panels and
        // the Book page use it too). Lines of text leave 7px of their line box
        // above and below the letters, so 57px of padding. No 40vh floor (its
        // centring added space on one side only), the next block adds no top
        // padding of its own when it has no background, or white or ivory
        // (a band's 3vw, the photo slider's 64px; any other colour keeps its
        // padding inside that colour) and the
        // block before drops its bottom padding (only one with no background).
        // After a cream panel (`even-text-gap`: its text already ends 62px
        // above its edge):
        // no padding, 5px up. After the photo slider, the slider keeps 53px
        // below its caption, so the caption's letters sit 64px above this
        // intro's own background (measured on its first slide; shorter
        // captions leave a little more). With a lotus divider between them (the
        // craft page adds one on phones and tablets), 64px either side of the
        // lotus instead, and the divider also shows on the 1024px-wide
        // upright iPad (its own 'mobile' setting stops below 1024).
        // A large display title that opens
        // the intro moves up the 8px more its line box leaves above the
        // letters than body text does (56px title: 15px; 18px body: 7px).
        // `[&&]` doubles the class so these beat the under-photo 112px rules.
        // A buttons-only row keeps its old spacing (it has no text to even).
        // `section-intro` names the block for the panel's own rules.
        'section-intro',
        tabletEven &&
          "[@media(min-width:768px)_and_(orientation:portrait)]:[section:not([class*='bg-']):has(+&)]:!pb-0 [@media(min-width:768px)_and_(orientation:portrait)]:!min-h-0 [@media(min-width:768px)_and_(orientation:portrait)]:[&>div>.editorial-display:first-child]:!-mt-[8px] [@media(min-width:768px)_and_(orientation:portrait)]:[&&]:!pt-[57px] [@media(min-width:768px)_and_(orientation:portrait)]:[&&]:!pb-[57px] [@media(min-width:768px)_and_(orientation:portrait)]:[.even-text-gap+&&]:!pt-0 [@media(min-width:768px)_and_(orientation:portrait)]:[.even-text-gap+&&]:!-mt-[5px] [@media(min-width:768px)_and_(orientation:portrait)]:[section.process-carousel.process-carousel:has(+&)]:!pb-[53px] [@media(min-width:768px)_and_(orientation:portrait)]:[section.process-carousel.process-carousel:has(+.lotus-divider+&)]:!pb-[53px] [@media(min-width:1024px)_and_(orientation:portrait)]:[.lotus-divider.lotus-divider:has(+&)]:!flex [@media(min-width:768px)_and_(orientation:portrait)]:[.lotus-divider.lotus-divider:has(+&)]:!mt-0 [@media(min-width:768px)_and_(orientation:portrait)]:[.lotus-divider.lotus-divider:has(+&)]:!pb-[64px] [@media(min-width:768px)_and_(orientation:portrait)]:[.lotus-divider.lotus-divider:has(+&.bg-white)]:!pb-0 [@media(min-width:768px)_and_(orientation:portrait)]:[.lotus-divider+&&.bg-white]:!pt-[57px] [@media(min-width:768px)_and_(orientation:portrait)]:[&+*]:!mt-0 [@media(min-width:768px)_and_(orientation:portrait)]:[&+section:not([class*='bg-'])]:!pt-0 [@media(min-width:768px)_and_(orientation:portrait)]:[&+section.bg-white]:!pt-0 [@media(min-width:768px)_and_(orientation:portrait)]:[&+section.bg-ivory]:!pt-0",
        // iPads held sideways (touch screens 1024px and wider in landscape; a
        // laptop or desktop, with a mouse, is unchanged): the same 64px. The
        // cream panels sit beside their photos there, so a panel before the
        // intro just drops its bottom padding, and the craft divider shows.
        tabletEven &&
          "[@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[section:not([class*='bg-']):has(+&)]:!pb-0 [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:!min-h-0 [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[&>div>.editorial-display:first-child]:!-mt-[8px] [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[&&]:!pt-[57px] [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[&&]:!pb-[57px] [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[.editorial-split.editorial-split:has(+&)]:!pb-0 [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[section.process-carousel.process-carousel:has(+&)]:!pb-[53px] [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[section.process-carousel.process-carousel:has(+.lotus-divider+&)]:!pb-[53px] [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[.lotus-divider.lotus-divider:has(+&)]:!flex [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[.lotus-divider.lotus-divider:has(+&)]:!mt-0 [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[.lotus-divider.lotus-divider:has(+&)]:!pb-[64px] [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[.lotus-divider.lotus-divider:has(+&.bg-white)]:!pb-0 [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[.lotus-divider+&&.bg-white]:!pt-[57px] [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[&+*]:!mt-0 [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[&+section:not([class*='bg-'])]:!pt-0 [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[&+section.bg-white]:!pt-0 [@media(min-width:1024px)_and_(orientation:landscape)_and_(hover:none)]:[&+section.bg-ivory]:!pt-0",
        // Phones: a white intro straight after a lotus divider starts the
        // divider's own 43px below its art (no 40vh floor, no top padding of
        // its own beyond the title's line box).
        tabletEven &&
          "[@media_screen_and_(max-width:767px)]:[.lotus-divider.lotus-divider:has(+&.bg-white)]:!pb-0 [@media_screen_and_(max-width:767px)]:[.lotus-divider+&&.bg-white]:!min-h-0 [@media_screen_and_(max-width:767px)]:[.lotus-divider+&&.bg-white]:!pt-[33px]",
        bgClass[bg],
        // The bottom padding scales with the PDF (48px at 1920, as
        // tightBottom gives today) so the gap to the form does too.
        appointmentPage && 'lg:pb-[2.5vw]',
      )}
      data-theme={dark ? 'dark' : 'light'}
      {...(noScrollAnim ? {} : { 'data-snap-section': true })}
      aria-label={eyebrow || undefined}
    >
      {/* Full-width hairline divider above the intro — per PDF p2 the
          rule spans nearly edge-to-edge of the content area, NOT a
          short centered line. Lives outside the max-w-2xl text column
          so it can reach the section's outer padding.
          MOBILE ONLY: hidden on lg+ via `lg:hidden` so the desktop
          intro headline rises ~80px (the divider's mb-20) closer to
          the top of the section — without the rule, the eyebrow +
          "Plan Your *Visit*" headline lands within the initial
          viewport on a 1080-tall display, instead of being pushed
          below the fold by the divider + its bottom margin. The
          divider still serves its editorial purpose on mobile where
          the section starts immediately under the top banner and
          benefits from the visual delimiter. */}
      {showTopDivider && (
        <div
          ref={dividerRef}
          className={cn(
            'w-full max-w-6xl h-px mb-16 lg:mb-20 lg:hidden',
            dark ? 'bg-offwhite/40' : 'bg-warm-gray/40',
            underPhoto && '[@media_screen]:hidden',
          )}
          aria-hidden="true"
        />
      )}

      <div
        className={cn(
          'mx-auto text-center',
          // PDF measures the closing statement at 42.5% of the artboard;
          // max-w-2xl wrapped it a line early. Only the section-caps
          // treatment widens — every other SectionIntro is untouched.
          sectionCaps
            ? bodyWidth === 'wide'
              ? 'max-w-2xl sbs:max-w-[52.5vw]'
              : 'max-w-2xl sbs:max-w-[42.5vw]'
            : 'max-w-2xl',
          // The vw-scaled heading (679px of 1920) outgrows max-w-2xl.
          appointmentPage && 'lg:max-w-[max(36rem,45vw)]',
        )}
      >

        {eyebrow && (
          <p
            ref={eyebrowRef}
            className={cn(
              'font-script italic text-eyebrow opacity-90 mb-3',
              onBanner,
              // PDF: Cormorant Light Italic 24px in its own #DD092B, which
              // (unlike brand-red, 4.41:1) clears 4.5:1 on white at small sizes.
              appointmentPage &&
                'lg:font-light lg:text-[length:max(1rem,1.25vw)] lg:text-[#DD092B] lg:opacity-100 lg:mb-[1.18vw]',
            )}
          >
            {eyebrow}
          </p>
        )}

        {/* The headline is optional (e.g. the FAQ page's buttons-only row).
            A real text check, not a truthiness one: a headline typed and then
            cleared is stored as an empty paragraph, which would still render
            a blank display-size line. */}
        {showHeadline && headline && (
        <div
          ref={headlineRef}
          // Two treatments:
          //  - 'display' (default, unchanged): inner-page intro display,
          //    bigger than the home page's EditorialSplit headlines because
          //    the section is centered with nothing competing for visual
          //    weight. Matches the PDF's "Plan Your Visit" at ~64px on a
          //    1920-wide artboard. Italic words render in brand red.
          //  - 'section-caps': the Founder's Vision closing statement —
          //    Cormorant Light capitals at the PDF's 40px/1921 = 2.08vw,
          //    with a maroon rule under its last word (the em's border) on
          //    a white or ivory background.
          // In both, only the last word is italic (accentLastWord), in red.
          // NOTE: `leading-tight` must sit AFTER the text-size utilities in
          // each branch. cn() runs tailwind-merge, which treats font-size as
          // conflicting with line-height — hoisting `leading-tight` to a
          // shared prefix made the later text-[...] classes strip it, which
          // silently changed the headline leading on every existing page.
          className={cn(
            onBanner,
            sectionCaps
              ? 'section-caps text-[1.4rem] md:text-[1.7rem] lg:text-[2.08vw] leading-tight mb-5 [&_em]:text-brand-red [&_i]:text-brand-red'
              : 'editorial-display text-[2.5rem] md:text-[3.5rem] lg:text-[4rem] leading-tight mb-6 [&_em]:text-brand-red [&_i]:text-brand-red',
            // A display title that belongs to the opening photo has no rule.
            (sectionCaps || !afterOpeningPhoto) && accentRule(bg),
            // PDF: Gill Sans Light 79.8px with the italic accent word in
            // Cormorant at 85px (1.065x), both with a 0.5px same-colour
            // stroke.
            appointmentPage &&
              'lg:text-[length:max(3rem,4.156vw)] lg:leading-[1.2] lg:mb-[1.19vw] lg:[&_em]:text-[1.065em] lg:[&_i]:text-[1.065em] lg:[-webkit-text-stroke:0.026vw_currentColor]',
          )}
        >
          <RichText data={accentLastWord(headline)} enableGutter={false} enableProse={false} />
        </div>
        )}

        {/* Spacer where the short centred maroon rule under a section-caps
            heading used to be (the PDF drew it at 6.45vw). The line now
            underlines the heading's last word instead (the em's bottom
            border); this keeps the spacing. */}
        {sectionCaps && showHeadline && <div className="h-px mb-5" aria-hidden="true" />}

        {body && (
          <div ref={bodyRef} className={cn(bodyClass, onBanner)}>
            <RichText data={body} enableGutter={false} enableProse={false} />
          </div>
        )}

        {/* The rest of the text, after the first sentence that the banner
            above carries; shown on the windows where the banner does. */}
        {restBelow && bodyBelowBanner && (
          <div
            ref={restRef}
            className={cn(
              bodyClass,
              'hidden',
              onPhoneBanner ? '[@media_screen]:block' : '[@media_screen_and_(min-width:768px)_and_(min-height:481px)]:block',
            )}
          >
            <RichText data={bodyBelowBanner} enableGutter={false} enableProse={false} />
          </div>
        )}

        {/* Optional CTA below the body. Renders in one of three styles:
              - filled-red:  solid brand-red rectangular button (PDF
                "Book Your Personal Consultation" on Craft Your Jewellery)
              - outlined:    transparent border-only rectangular button
              - arrow:       italic Cormorant CTA with a red-circle arrow
                             (matches the EditorialCta used on home page) */}
        {ctaLabel &&
          (() => {
            const href = resolveLinkHref(ctaLink)
            if (!href) return null
            const style = (ctaStyle || 'filled-red') as
              | 'filled-red'
              | 'outlined'
              | 'arrow'
            const targetProps = ctaLink?.newTab
              ? { rel: 'noopener noreferrer' as const, target: '_blank' as const }
              : {}

            // Rectangular button classes, shared by the single button and the pair.
            const buttonClass = (filled: boolean) =>
              cn(
                // Mobile: smaller horizontal padding (px-6) + allow
                // the label to wrap so long CTAs like "Book Your
                // Personal Consultation" don't push the button (and
                // its containing block) past the 375px viewport on
                // iPhone SE. `text-center` keeps wrapped labels
                // visually centered. `max-w-full` is the hard cap
                // so the button can never exceed its parent width.
                // lg+: original generous padding + nowrap (plenty
                // of horizontal room on desktop, the editorial
                // single-line CTA is intentional).
                'inline-flex items-center justify-center px-6 py-3 lg:px-8 font-body uppercase text-center max-w-full lg:whitespace-nowrap',
                'text-sm md:text-base tracking-wider transition-colors duration-200',
                filled
                  ? 'bg-brand-red text-white border border-brand-red hover:bg-brand-red/90'
                  : dark
                    ? 'border border-offwhite/60 text-offwhite hover:bg-offwhite hover:text-ink'
                    : 'border border-warm-gray/60 text-warm-gray hover:bg-warm-gray hover:text-cream',
              )

            // Optional second button: the pair sits side by side from `sm`,
            // stacked full width on phones (as in VisitInfo). The arrow style
            // has no paired form, so a first button set to arrow renders
            // outlined here.
            const href2 = cta2Label ? resolveLinkHref(cta2Link) : null
            if (cta2Label && href2) {
              const target2Props = cta2Link?.newTab
                ? { rel: 'noopener noreferrer' as const, target: '_blank' as const }
                : {}
              return (
                <div
                  ref={ctaRef}
                  className="mt-8 flex flex-col sm:flex-row justify-center gap-3 sm:gap-4 w-full max-w-full"
                >
                  <Link
                    href={href}
                    {...targetProps}
                    className={buttonClass(style === 'filled-red')}
                    style={{ fontWeight: 400, letterSpacing: '0.08em' }}
                  >
                    {ctaLabel}
                  </Link>
                  <Link
                    href={href2}
                    {...target2Props}
                    className={buttonClass((cta2Style || 'filled-red') === 'filled-red')}
                    style={{ fontWeight: 400, letterSpacing: '0.08em' }}
                  >
                    {cta2Label}
                  </Link>
                </div>
              )
            }

            if (style === 'arrow') {
              return (
                <div ref={ctaRef} className="mt-8 flex justify-center">
                  <EditorialCta
                    label={ctaLabel}
                    href={href}
                    arrowPosition="right"
                    newTab={Boolean(ctaLink?.newTab)}
                    className={dark ? 'text-offwhite' : 'text-ink'}
                  />
                </div>
              )
            }

            // Rectangular button (filled-red OR outlined).
            const filled = style === 'filled-red'
            return (
              <div ref={ctaRef} className="mt-8 flex justify-center w-full max-w-full">
                <Link
                  href={href}
                  {...targetProps}
                  className={buttonClass(filled)}
                  style={{ fontWeight: 400, letterSpacing: '0.08em' }}
                >
                  {ctaLabel}
                </Link>
              </div>
            )
          })()}
      </div>
    </section>
  )
}

export default SectionIntroBlock
