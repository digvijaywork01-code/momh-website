import React from "react";
import { getImageProps } from "next/image";
import type { ImageVM } from "./toViewModel";

/*
 * One image of the Colour's Story page, through next/image's optimizer.
 * Width and height come from the Media record, so the box is reserved before the
 * image loads. Never cropped: callers give it `w-full h-auto` or `object-contain`.
 * quality 75 is one of the two values next.config.ts allows (70 and 75).
 */

type Props = {
  image: ImageVM;
  sizes: string;
  className?: string;
  /** Plaster and plaques load eagerly; every chapter image is lazy, so hidden chapters cost nothing. */
  eager?: boolean;
  /** Only the hero plaster, the first paint. */
  highPriority?: boolean;
  /** Decorative images (plaster, plaque cut-outs) get alt="" and are hidden from screen readers. */
  decorative?: boolean;
  /** A lazy image FocusOnHash may switch to eager before its chapter is chosen (the opener). */
  prefetchable?: boolean;
  /** With the phone design and its upright pictures (motion.ts PHONE_ART_QUERY: under 1024 px wide, or on a touch screen up to 1366 px
   *  wide, up to 79 wide by 100 tall), this upright
   *  picture in its place (the opener's finishedPhone), through <picture>: a phone downloads only
   *  it. On its side a phone has the landscape picture and its stone, as a tablet does (review, 2 Nov). */
  phone?: ImageVM | null;
};

export default function SlotImage({
  image,
  sizes,
  className,
  eager = false,
  highPriority = false,
  decorative = false,
  prefetchable = false,
  phone = null,
}: Props) {
  const alt = decorative ? "" : image.alt;
  const { props } = getImageProps({
    src: image.url,
    alt,
    width: image.width,
    height: image.height,
    sizes,
    quality: 75,
    // The hero plaster is the first paint: `priority` (never with `loading`, Next refuses
    // both) tells Next it is meant to be eager, so its dev LCP check stays quiet.
    ...(highPriority ? { priority: true } : { loading: eager ? "eager" : "lazy" }),
  });
  // As in GatedVariantImage (#208): never spread an HTML-cased `fetchpriority`; React 19
  // warns about it. fetchPriority is set camel-cased below instead.
  const { style, ...restProps } = props;
  const rest = { ...restProps } as Record<string, unknown>;
  delete rest.fetchpriority;
  delete rest.fetchPriority;
  const img = (
    // eslint-disable-next-line @next/next/no-img-element -- getImageProps output, same as GatedVariantImage
    <img
      {...(rest as React.ImgHTMLAttributes<HTMLImageElement>)}
      alt={alt}
      aria-hidden={decorative || undefined}
      fetchPriority={highPriority ? "high" : undefined}
      data-mc-prefetch={prefetchable || undefined}
      className={className}
      style={style}
    />
  );
  if (!phone) return img;
  const { props: p } = getImageProps({
    src: phone.url,
    alt,
    width: phone.width,
    height: phone.height,
    sizes: "100vw",
    quality: 75,
  });
  // `contents`: the <img> lays out as it would alone.
  return (
    <picture className="contents">
      {/* (motion.ts PHONE_ART_QUERY, written out: that module is client-only and this is server code.) */}
      <source
        media="(max-width: 1023px) and (max-aspect-ratio: 79/100), (max-width: 1366.98px) and (max-aspect-ratio: 79/100) and (hover: none)"
        srcSet={p.srcSet}
        sizes={p.sizes}
        width={phone.width}
        height={phone.height}
      />
      {img}
    </picture>
  );
}
