'use client'

import Hero from '@/components/hero'
import Features from '@/components/features'
import BuildYours from '@/components/build-yours'
import { useEffect, useRef, useState } from 'react'
import { LangProvider, LangToggle, useLang } from '@/lib/i18n'
import { BoardCountProvider, useBoardCount } from '@/lib/board-count'
import { REPO } from '@/lib/links'

/**
 * ⚠ THIS REPLACED A STATIC "SYS.ONLINE" STRING — decorative text shaped like
 * telemetry, sitting next to a live-looking dot, reporting nothing. It was also
 * `hidden sm:block`, so on a phone it did not appear at all.
 *
 * The header is fixed, so this is the one place the number is on screen at every
 * scroll position — which is the answer to it being buried above the footer. And
 * a real number is a better use of the slot than a fake status light.
 *
 * ⚠ The mobile row already carries PB//2.0 and the PT/EN toggle, so only the dot
 * and the figure show there; the word arrives from `sm` up.
 */
function LiveCount() {
  const { t } = useLang()
  const { boards, loaded } = useBoardCount()

  return (
    <p className="font-mono text-xs text-muted-foreground" aria-live="polite">
      <span
        className="mr-2 inline-block size-2 rounded-full bg-primary align-middle"
        aria-hidden="true"
      />
      <span className="text-primary">{loaded ? boards : '—'}</span>
      <span className="hidden sm:inline"> {t.nav.counted}</span>
    </p>
  )
}

/**
 * ⚠ BOTTOM-LEFT, NOT THE CLASSIC TOP-RIGHT 45° RIBBON.
 *
 * The top-right corner is already the fixed header — language toggle and the
 * live board count — and at 320px that row is full. A corner ribbon there would
 * sit on top of them; a top-LEFT one would sit on the PB//2.0 wordmark. So it
 * goes bottom-left, where nothing else lives at any breakpoint.
 *
 * Also not a rotated banner: this page is flat type on black with square
 * bordered cards, and a 45° graphic stapled to the corner is from a different
 * design language. Same card idiom, same tokens, no new colours.
 *
 * ⚠ Hidden from screen readers as a duplicate — the repo is already linked in
 * the copy several times, and a fixed decorative link repeated in the tab order
 * is noise for anyone navigating by keyboard.
 */
function ForkRibbon({ hidden }: { hidden: boolean }) {
  const { t } = useLang()
  return (
    <a
      href={REPO}
      target="_blank"
      rel="noreferrer"
      aria-hidden={hidden}
      tabIndex={hidden ? -1 : undefined}
      className={`fixed bottom-4 left-4 z-50 hidden rounded-md border border-border bg-card/90 px-3 py-2 font-mono text-xs text-muted-foreground backdrop-blur transition-all duration-200 hover:border-primary/50 hover:text-primary sm:block ${
        hidden ? 'pointer-events-none translate-y-2 opacity-0' : 'opacity-100'
      }`}
    >
      <span className="text-primary">{'//'}</span> {t.build.forkRibbon}
    </a>
  )
}

function Shell() {
  const { t } = useLang()

  /**
   * ⚠ THE RIBBON COVERED THE FOOTER, and how that shipped is the lesson.
   * It was placed bottom-left to clear the fixed header, and I then verified it
   * against the header at three widths — the element I had just moved away from
   * — and never against the footer, which is the OTHER thing living at the
   * bottom. A fixed bottom-left element always collides with whatever sits at
   * bottom-left once the page is scrolled to the end. Checking the constraint I
   * was thinking about, and not the one I created.
   *
   * It now steps aside when the footer comes into view: floating while you read,
   * gone by the time you reach the thing it would cover.
   */
  const footerRef = useRef<HTMLElement>(null)
  const [footerVisible, setFooterVisible] = useState(false)

  useEffect(() => {
    const el = footerRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setFooterVisible(e.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 flex items-center justify-between px-4 py-5 sm:px-6 md:px-12">
        <p className="font-mono text-sm font-bold tracking-widest">
          PB<span className="text-primary">//</span>2.0
        </p>
        <div className="flex items-center gap-2 sm:gap-4">
          <LangToggle />
          <LiveCount />
        </div>
      </header>

      <main>
        <Hero />
        <Features />
        <BuildYours />
      </main>

      <ForkRibbon hidden={footerVisible} />

      <footer ref={footerRef} className="border-t border-border px-6 py-8 md:px-12">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <p className="font-mono text-xs text-muted-foreground">{t.footer.left}</p>
          <p className="font-mono text-xs text-muted-foreground">{t.footer.right}</p>
        </div>
      </footer>
    </>
  )
}

export default function Page() {
  return (
    <LangProvider>
      {/* One fetch for the whole page: the fixed header and the stat block both
          read it. Two useEffects would be two requests per visitor. */}
      <BoardCountProvider>
        <Shell />
      </BoardCountProvider>
    </LangProvider>
  )
}
