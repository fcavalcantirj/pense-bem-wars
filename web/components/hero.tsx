'use client'

import dynamic from 'next/dynamic'
import { useLang } from '@/lib/i18n'

const DeviceScene = dynamic(() => import('@/components/device-scene'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center">
      <p className="font-mono text-xs text-muted-foreground">
        {'LOADING...'}
        <span className="animate-blink">_</span>
      </p>
    </div>
  ),
})

export default function Hero() {
  const { t } = useLang()

  return (
    <section className="relative flex min-h-svh flex-col overflow-hidden">
      {/* 3D scene fills the hero */}
      <div className="absolute inset-0">
        <DeviceScene />
      </div>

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
            {t.hero.drag}
          </p>
        </div>
      </div>
    </section>
  )
}
