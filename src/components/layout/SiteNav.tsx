'use client'

import { useState } from 'react'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import LocaleSwitcher from './LocaleSwitcher'

type NavItem = { hubVi: string; label: string }

type Props = {
  brand: string
  items: NavItem[]
  authorsLabel: string
  locale: Locale
}

/**
 * Modern Authority header: ONE slim sticky bar.
 * Wordmark left · section nav inline (desktop) · Authors + VI|EN right ·
 * hamburger panel on mobile. Replaces the old 3-tier masthead + separate
 * StickyNavBar — the brand "weight" now lives in the homepage hero, freeing
 * vertical space and reading as contemporary rather than ceremonial.
 */
// The English section labels are longer: the English header row is ~1290px of
// fixed content (logo, menu, Authors, VI/EN) against ~1200px in Vietnamese.
// At 1280-1359px it ran up to 49px past the screen (audit 23/12/2026), so the
// English inline menu starts at 1360px (1366 laptops keep it) and the menu
// button covers narrower screens. Vietnamese keeps the July xl (1280px).
// Full class strings so Tailwind generates them.
const BP = {
  vi: { show: 'hidden xl:flex', hide: 'flex xl:hidden', panel: 'xl:hidden' },
  en: { show: 'hidden min-[1360px]:flex', hide: 'flex min-[1360px]:hidden', panel: 'min-[1360px]:hidden' },
} as const

export default function SiteNav({ brand, items, authorsLabel, locale }: Props) {
  const [open, setOpen] = useState(false)
  const bp = BP[locale] ?? BP.vi

  return (
    <header className="sticky top-0 z-50">
      <div aria-hidden className="h-[3px] bg-[var(--color-gold)]" />
      <div className="bg-[var(--color-paper)]/90 backdrop-blur-md border-b border-[var(--color-line)]">
        <div className="mx-auto w-full max-w-[1400px] px-6 lg:px-10 flex items-center justify-between gap-6 h-16">
          {/* Firm logo (official file 06) above the publication's wordmark, a
              logo, not a page heading (page bodies own the h1). Stacked so the
              block stays narrower than the July wordmark alone: the six-label
              nav has only ~15px to spare at 1280px. */}
          <Link href="/" onClick={() => setOpen(false)} className="flex-shrink-0 flex flex-col items-start gap-0.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/asset/jurion/jurion-logo-transparent.webp"
              alt="Jurion & Partners"
              width={720}
              height={184}
              className="block h-6 md:h-7 w-auto"
            />
            <span className="font-[family-name:var(--font-cormorant)] text-base md:text-lg leading-none font-semibold tracking-[0.01em] text-[var(--color-burgundy)]">
              {brand}
            </span>
          </Link>

          {/* Desktop section nav — shown at xl+, where six Vietnamese labels fit
              on one row; below that the hamburger panel takes over. */}
          <nav className={`${bp.show} items-center gap-x-4 2xl:gap-x-6`}>
            {items.map((i) => (
              <Link
                key={i.hubVi}
                // @ts-expect-error — pathnames keyed on VI slugs
                href={i.hubVi}
                className="editorial-link font-[family-name:var(--font-inter)] text-[11px] uppercase tracking-[0.1em] text-[var(--color-charcoal)] hover:text-[var(--color-burgundy)] transition-colors whitespace-nowrap"
              >
                {i.label}
              </Link>
            ))}
          </nav>

          {/* Desktop utilities */}
          <div className={`${bp.show} items-center gap-5 flex-shrink-0`}>
            <Link
              href="/tac-gia"
              className="font-[family-name:var(--font-inter)] text-[11px] uppercase tracking-[0.1em] text-[var(--color-ink-muted)] hover:text-[var(--color-burgundy)] transition-colors"
            >
              {authorsLabel}
            </Link>
            <span aria-hidden className="h-4 w-px bg-[var(--color-line)]" />
            <LocaleSwitcher currentLocale={locale} />
          </div>

          {/* Mobile / tablet controls */}
          <div className={`${bp.hide} items-center gap-4`}>
            <LocaleSwitcher currentLocale={locale} />
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label={open ? 'Close menu' : 'Open menu'}
              className="p-1 text-[var(--color-burgundy)]"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
                {open ? (
                  <>
                    <path d="M6 6l12 12" />
                    <path d="M18 6L6 18" />
                  </>
                ) : (
                  <>
                    <path d="M4 7h16" />
                    <path d="M4 12h16" />
                    <path d="M4 17h16" />
                  </>
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile / tablet panel */}
        {open ? (
          <nav className={`${bp.panel} border-t border-[var(--color-line)] bg-[var(--color-paper)]`}>
            <div className="mx-auto w-full max-w-[1400px] px-6 lg:px-10 py-3 flex flex-col">
              {items.map((i) => (
                <Link
                  key={i.hubVi}
                  // @ts-expect-error — pathnames keyed on VI slugs
                  href={i.hubVi}
                  onClick={() => setOpen(false)}
                  className="py-3 border-b border-[var(--color-line)]/70 font-[family-name:var(--font-cormorant)] text-lg text-[var(--color-ink)] hover:text-[var(--color-burgundy)] transition-colors"
                >
                  {i.label}
                </Link>
              ))}
              <Link
                href="/tac-gia"
                onClick={() => setOpen(false)}
                className="pt-4 font-[family-name:var(--font-inter)] text-[11px] uppercase tracking-[0.18em] text-[var(--color-ink-muted)] hover:text-[var(--color-burgundy)] transition-colors"
              >
                {authorsLabel}
              </Link>
            </div>
          </nav>
        ) : null}
      </div>
    </header>
  )
}
