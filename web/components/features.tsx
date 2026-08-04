'use client'

import {
  Binary,
  BookOpen,
  CircleDot,
  Sprout,
  Swords,
  Trophy,
} from 'lucide-react'
import { WifiOff } from 'lucide-react'
import { useLang } from '@/lib/i18n'

const REPO = 'https://github.com/fcavalcantirj/pense-bem-esp32'

const TODAY_ICONS = [WifiOff, Binary, CircleDot, BookOpen]
const NEXT_ICONS = [Swords, Sprout, Trophy]

/**
 * ⚠ TWO LISTS, AND THE SPLIT IS THE POINT.
 *
 * Everything under SHIPS TODAY exists on a board you can flash right now.
 * Everything under NEXT does not exist at all. An earlier version of this page
 * listed duels, a pet and leaderboards beside "offline-first" in one
 * undifferentiated grid, in the present tense, as though you could buy them —
 * next to a spec strip claiming a chip the device does not have and a battery
 * life nobody ever measured.
 *
 * If a feature moves from NEXT to SHIPS TODAY, it moves because it was built.
 */
export default function Features() {
  const { t } = useLang()

  return (
    <section id="features" className="border-t border-border px-6 py-24 md:px-12">
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-xs tracking-[0.3em] text-primary">
          {t.features.kicker}
        </p>
        <h2 className="mt-4 max-w-xl text-balance font-mono text-3xl font-bold tracking-tight md:text-4xl">
          {t.features.title}
        </h2>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {t.features.today.map((f, i) => {
            const Icon = TODAY_ICONS[i]
            return (
              <article
                key={f.code}
                className="group rounded-lg border border-border bg-card p-6 transition-colors hover:border-primary/50"
              >
                <div className="flex items-center justify-between">
                  <Icon className="size-5 text-primary" aria-hidden="true" />
                  <span className="font-mono text-xs text-muted-foreground">
                    {f.code}
                  </span>
                </div>
                <h3 className="mt-5 font-mono text-base font-bold">{f.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {f.body}
                </p>
              </article>
            )
          })}
        </div>

        {/* Spec strip — every line is a measured fact about the real board. */}
        <dl className="mt-16 grid grid-cols-2 gap-8 border-t border-border pt-10 md:grid-cols-4">
          {t.features.specs.map(([term, def]) => (
            <div key={term}>
              <dt className="font-mono text-xs tracking-widest text-muted-foreground">
                {term}
              </dt>
              <dd className="mt-2 font-mono text-sm text-foreground">{def}</dd>
            </div>
          ))}
        </dl>

        {/* ── NEXT ─────────────────────────────────────────────────────────── */}
        <div className="mt-24 border-t border-dashed border-border pt-16">
          <p className="font-mono text-xs tracking-[0.3em] text-muted-foreground">
            {t.features.nextKicker}
          </p>
          <h2 className="mt-4 max-w-2xl text-balance font-mono text-2xl font-bold tracking-tight md:text-3xl">
            {t.features.nextTitle}
          </h2>
          <p className="mt-4 max-w-lg text-pretty text-sm leading-relaxed text-muted-foreground">
            {t.features.nextBody}
          </p>

          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {t.features.next.map((f, i) => {
              const Icon = NEXT_ICONS[i]
              return (
                <article
                  key={f.title}
                  className="rounded-lg border border-dashed border-border bg-transparent p-6"
                >
                  <div className="flex items-center justify-between">
                    <Icon
                      className="size-5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span className="rounded border border-border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                      {t.features.notBuilt}
                    </span>
                  </div>
                  <h3 className="mt-5 font-mono text-base font-bold text-muted-foreground">
                    {f.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {f.body}
                  </p>
                </article>
              )
            })}
          </div>

          <a
            href={REPO}
            target="_blank"
            rel="noreferrer"
            className="mt-10 inline-flex items-center justify-center rounded-md border border-primary/40 bg-secondary/60 px-6 py-3 font-mono text-sm text-foreground transition-colors hover:bg-secondary"
          >
            {t.features.starCta}
          </a>
        </div>
      </div>
    </section>
  )
}
