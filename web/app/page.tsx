'use client'

import Hero from '@/components/hero'
import Features from '@/components/features'
import BuildYours from '@/components/build-yours'
import { LangProvider, LangToggle, useLang } from '@/lib/i18n'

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
          <p className="hidden font-mono text-xs text-muted-foreground sm:block">
            <span
              className="mr-2 inline-block size-2 rounded-full bg-primary align-middle"
              aria-hidden="true"
            />
            {t.nav.status}
          </p>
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
      <Shell />
    </LangProvider>
  )
}
