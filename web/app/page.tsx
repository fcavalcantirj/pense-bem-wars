'use client'

import Hero from '@/components/hero'
import Features from '@/components/features'
import BuildYours from '@/components/build-yours'
import { LangProvider, LangToggle, useLang } from '@/lib/i18n'
import { BoardCountProvider, useBoardCount } from '@/lib/board-count'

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

function Shell() {
  const { t } = useLang()

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 flex items-center justify-between px-6 py-5 md:px-12">
        <p className="font-mono text-sm font-bold tracking-widest">
          PB<span className="text-primary">//</span>2.0
        </p>
        <div className="flex items-center gap-4">
          <LangToggle />
          <LiveCount />
        </div>
      </header>

      <main>
        <Hero />
        <Features />
        <BuildYours />
      </main>

      <footer className="border-t border-border px-6 py-8 md:px-12">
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
