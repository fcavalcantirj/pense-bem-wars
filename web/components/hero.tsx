'use client'

/* ⚠ THE 3D DEVICE IS DELETED, AND HERE IS WHY THAT WAS CONFUSING.
 *
 * This hero shipped with a react-three-fiber canvas rendering an invented
 * handheld — a 4x3 keypad and a D-pad on a device that has two buttons. On the
 * deployed reference it was invisible, so the page read as clean type on black
 * and that became the look everyone wanted. It was invisible because drei's
 * <Environment preset> fetches its HDRI from a CDN, and until that resolves the
 * Suspense fallback renders null. Locally, cached, it loads — and a giant
 * mis-modelled Game Boy lands on top of the headline.
 *
 * So the design everyone liked WAS this component failing. Rather than depend on
 * a race, the canvas is gone. Everything else in this file is byte-for-byte the
 * original: same classes, same spacing, same structure.
 */
import { useLang } from '@/lib/i18n'

export default function Hero() {
  const { t } = useLang()

  return (
    <section className="relative flex min-h-svh flex-col overflow-hidden bg-[radial-gradient(120%_85%_at_58%_-10%,#2d261e_0%,#241f19_38%,#1c1814_72%,#171310_100%)]">
      {/* ⚠ THAT GRADIENT IS NOT DECORATION — IT IS WHAT THE 3D CANVAS USED TO PAINT.
          The deleted scene carried `<color attach="background" args={['#211d18']} />`
          plus fog and a warm spotlight, so the canvas was rendering the hero's
          entire backdrop. Removing the device also removed the background, and
          the page went flat near-black — a real regression that had nothing to do
          with the model and was only visible side-by-side against the reference.
          Lesson: deleting a visual component can take unrelated visuals with it. */}

      {/* Subtle scanline / grid overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent,transparent_3px,oklch(0_0_0/0.08)_3px,oklch(0_0_0/0.08)_4px)]"
      />

      {/* Copy overlay */}
      <div className="pointer-events-none relative z-10 flex flex-1 flex-col justify-between px-6 py-24 md:px-12">
        <div className="mx-auto w-full max-w-6xl">
          <p className="font-mono text-xs tracking-[0.3em] text-primary md:text-sm">
            {t.hero.kicker}
          </p>
        </div>

        <div className="mx-auto w-full max-w-6xl">
          <h1 className="max-w-2xl text-balance font-mono text-4xl font-bold leading-tight tracking-tight md:text-6xl">
            {t.hero.title1}
            <br />
            <span className="text-primary">{t.hero.title2}</span>
            <br />
            {t.hero.title3}
            <span className="animate-blink text-primary">_</span>
          </h1>
          <p className="mt-6 max-w-md text-pretty leading-relaxed text-muted-foreground">
            {t.hero.body}
          </p>
          <div className="pointer-events-auto mt-8 flex flex-wrap items-center gap-4">
            <a
              href="#build"
              className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-3 font-mono text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90"
            >
              {t.hero.cta}
            </a>
            <a
              href="#features"
              className="inline-flex items-center justify-center rounded-md border border-border bg-secondary/60 px-6 py-3 font-mono text-sm text-secondary-foreground backdrop-blur transition-colors hover:bg-secondary"
            >
              {t.hero.alt}
            </a>
          </div>
          <p className="mt-6 font-mono text-xs text-muted-foreground">
            {t.hero.scroll}
          </p>
        </div>
      </div>
    </section>
  )
}
