'use client'

import Image, { type ImageProps } from 'next/image'
import { useState, type SyntheticEvent } from 'react'
import { needsUnoptimized, siteMediaSrc } from '@/lib/media-src'

type Props = Omit<ImageProps, 'src' | 'alt' | 'unoptimized' | 'onLoad' | 'onError'> & {
  src?: string | null
  alt: string
  /** Shown instead when `src` is missing or fails; a /public file. */
  fallbackSrc?: string | null
  /** Alt text for the fallback; editorial illustrations default to decorative. */
  fallbackAlt?: string
}

/**
 * next/image for CMS media that loads on any host serving the Worker:
 * same-site media becomes a relative path rendered without the optimizer,
 * while /public files keep it. A failed image swaps to `fallbackSrc`, or is
 * removed so the frame's own placeholder shows, never a broken icon.
 *
 * Images still loading after hydration fade in (see .site-img in globals.css);
 * images already decoded, and pages without JavaScript, show at once.
 */
export default function SiteImage({ src, alt, fallbackSrc, fallbackAlt = '', className, ...rest }: Props) {
  const primary = siteMediaSrc(src)
  const fallback = fallbackSrc && fallbackSrc !== primary ? fallbackSrc : null
  const [stage, setStage] = useState<'primary' | 'fallback' | 'none'>(primary ? 'primary' : fallback ? 'fallback' : 'none')

  const current = stage === 'primary' ? primary : stage === 'fallback' ? fallback : null
  if (!current) return null

  const onError = () => setStage(stage === 'primary' && fallback ? 'fallback' : 'none')
  const onLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    event.currentTarget.dataset.reveal = 'done'
  }
  const ref = (img: HTMLImageElement | null) => {
    // Hide only images that are still arriving once React is running.
    if (img && !img.complete && img.dataset.reveal !== 'done') img.dataset.reveal = 'pending'
  }

  return (
    <Image
      {...rest}
      key={current}
      ref={ref}
      src={current}
      alt={stage === 'primary' ? alt : fallbackAlt}
      unoptimized={needsUnoptimized(current)}
      onLoad={onLoad}
      onError={onError}
      className={className ? `site-img ${className}` : 'site-img'}
    />
  )
}
