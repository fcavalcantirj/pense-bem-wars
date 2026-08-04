import Hero from '@/components/hero'
import Features from '@/components/features'
import BuildYours from '@/components/build-yours'

export default function Page() {
  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 flex items-center justify-between px-6 py-5 md:px-12">
        <p className="font-mono text-sm font-bold tracking-widest">
          PB<span className="text-primary">//</span>2.0
        </p>
        <p className="font-mono text-xs text-muted-foreground">
          <span className="mr-2 inline-block size-2 rounded-full bg-primary align-middle" aria-hidden="true" />
          SYS.ONLINE
        </p>
      </header>

      <main>
        <Hero />
        <Features />
        <BuildYours />
      </main>

      <footer className="border-t border-border px-6 py-8 md:px-12">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <p className="font-mono text-xs text-muted-foreground">
            PENSE BEM 2.0 — AN UNOFFICIAL LOVE LETTER TO A CLASSIC
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            {'© 2026 // BUILT WITH SAUDADE'}
          </p>
        </div>
      </footer>
    </>
  )
}
