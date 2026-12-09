import { notFound } from 'next/navigation'

import type { Page as PageType } from '@/payload-types'

import { RenderBlocks } from '@/blocks/RenderBlocks'
import type { Metadata } from 'next'

import { getCachedDocument } from '@/utilities/getDocument'
import { generateMeta } from '@/utilities/generateMeta'

export async function generateMetadata(): Promise<Metadata> {
  let page: PageType | undefined
  try {
    page = (await getCachedDocument('pages', 'craft-your-jewellery', 2)()) as PageType | undefined
  } catch {
    page = undefined
  }
  return generateMeta({ doc: page ?? null, pageTitle: 'Craft Your Jewellery' })
}

/**
 * /craft-your-jewellery — Payload-managed editorial page.
 *
 * Mirrors `/plan-your-visit` exactly — server component, fetches the
 * `craft-your-jewellery` Page from Payload at depth 2, renders the layout
 * array via the shared dispatcher. Returns 404 if the page hasn't been
 * seeded or published.
 */
export default async function CraftYourJewelleryPage() {
  let page: PageType | undefined
  try {
    page = (await getCachedDocument('pages', 'craft-your-jewellery', 2)()) as
      | PageType
      | undefined
  } catch {
    page = undefined
  }

  const layout = page?.layout
  const hasContent = Array.isArray(layout) && layout.length > 0

  if (!hasContent) {
    notFound()
  }

  // Phones and tablets (under 1024px): the gold lotus divider between the
  // photo slider and the intro that follows it, as between sections elsewhere
  // (the Divider block's own 'mobile' setting, so desktop is unchanged). Added
  // here rather than in the page's content so it ships with the code; skipped
  // if an editor has already put a divider there.
  type Block = NonNullable<PageType['layout']>[number]
  const blocks = (layout as Block[]).flatMap((block, i, all): Block[] =>
    block.blockType === 'processCarousel' && all[i + 1] && all[i + 1].blockType !== 'divider'
      ? [
          block,
          {
            blockType: 'divider',
            id: `${block.id ?? 'process'}-divider`,
            showOn: 'mobile',
            desktopSpacing: 'large',
            mobileSpacing: 'large',
          } as Block,
        ]
      : [block],
  )

  // As on /about: on phones too the title and its first sentence sit on the
  // haveli photo (centred at its bottom), and on laptops and desktops the
  // photo fills exactly the first screen.
  return <RenderBlocks blocks={blocks} introOnBannerPhone bannerFillsScreen />
}

export const dynamic = 'force-static'
export const revalidate = 600
