'use client'

import { WifiOff, Binary, CircleDot, BookOpen, Swords, Sprout, Trophy } from 'lucide-react'
import { useLang } from '@/lib/i18n'

const REPO = 'https://github.com/fcavalcantirj/pense-bem-esp32'
const BOARD = 'https://www.aliexpress.com/w/wholesale-lilygo-t-display-esp32.html'


/* ⚠ Icons live here, copy lives in lib/i18n.tsx — the two lists are indexed
   together, so a card added in one must be added in the other. */
const TODAY_ICONS = [WifiOff, Binary, CircleDot, BookOpen]
const NEXT_ICONS = [Swords, Sprout, Trophy]


/**
 * The duel, drawn.
 *
 * ⚠ THIS IS THE BOARD THAT EXISTS. Two buttons on the right edge, a wide screen,
 * nothing else. The last device drawing on this site was a 3D render of an
 * INVENTED handheld — a 4x3 keypad and a D-pad — and it was rejected three times
 * before the page settled on clean type. A diagram is more persuasive than prose,
 * so an inaccurate one does more damage than no diagram at all.
 *
 * ⚠ INLINE SVG, NOT AN IMAGE FILE: a few hundred bytes, no new dependency, sharp
 * at any width, and it inherits the palette via currentColor so it cannot drift
 * from the tokens the rest of the page uses.
 *
 * ⚠ It carries its own "not built" label. The section heading already says so,
 * but a picture reads as a product shot unless the caption argues otherwise.
 */
function DuelDiagram({ noServer, notBuilt }: { noServer: string; notBuilt: string }) {
  const board = (x: number) => (
    <g transform={`translate(${x} 30)`}>
      {/* body */}
      <rect width="120" height="76" rx="8" className="fill-none stroke-border" strokeWidth="2" />
      {/* screen */}
      <rect x="10" y="12" width="82" height="52" rx="3" className="fill-none stroke-primary" strokeWidth="2" />
      {/* the two buttons — the real board has exactly these */}
      <circle cx="106" cy="26" r="5" className="fill-none stroke-border" strokeWidth="2" />
      <circle cx="106" cy="50" r="5" className="fill-none stroke-border" strokeWidth="2" />
    </g>
  )

  return (
    <figure className="mt-8">
      <svg
        viewBox="0 0 420 150"
        role="img"
        aria-label="Two boards talking directly to each other over ESP-NOW, with no server in between"
        className="w-full max-w-xl"
      >
        {board(0)}
        {board(300)}
        {/* the link: three arcs each way, meeting in the middle */}
        <g className="stroke-primary" fill="none" strokeWidth="2" strokeLinecap="round">
          {/* ⚠ GEOMETRY VERIFIED BY RENDERING IT, not by reading it. The first
              two attempts were wrong in ways only a picture shows: the arcs
              overlapped the board bodies, and they bulged INWARD so the waves
              read as converging on the label instead of radiating from each
              board. Sweep flag 1 on the left and 0 on the right is what makes
              each set emanate outward from its own device.
              Boards occupy x 0..120 and 300..420; the label spans roughly
              182..238; these arcs live in the clear space between. */}
          {[0, 1, 2].map((i) => (
            <path key={`l${i}`} d={`M ${130 + i * 10} 52 A 16 16 0 0 1 ${130 + i * 10} 84`} opacity={0.95 - i * 0.28} />
          ))}
          {[0, 1, 2].map((i) => (
            <path key={`r${i}`} d={`M ${290 - i * 10} 52 A 16 16 0 0 0 ${290 - i * 10} 84`} opacity={0.95 - i * 0.28} />
          ))}
        </g>
        <text x="210" y="73" textAnchor="middle" className="fill-primary font-mono" fontSize="13" fontWeight="bold">
          ESP-NOW
        </text>
        <text x="210" y="132" textAnchor="middle" className="fill-muted-foreground font-mono" fontSize="11">
          {noServer}
        </text>
      </svg>
      <figcaption className="mt-3 font-mono text-xs text-muted-foreground/70">
        ⚠ {notBuilt}
      </figcaption>
    </figure>
  )
}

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
          {t.features.today.map((f, i) => (
            <article
              key={f.code}
              className="group rounded-lg border border-border bg-card p-6 transition-colors hover:border-primary/50"
            >
              <div className="flex items-center justify-between">
                {(() => { const I = TODAY_ICONS[i]; return <I className="size-5 text-primary" aria-hidden="true" /> })()}
                <span className="font-mono text-xs text-muted-foreground">
                  {f.code}
                </span>
              </div>
              <h3 className="mt-5 font-mono text-base font-bold">{f.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {f.body}
              </p>
            </article>
          ))}
        </div>

        {/* Spec strip */}
        <dl className="mt-16 grid grid-cols-2 gap-8 border-t border-border pt-10 md:grid-cols-4">
          {t.features.specs.map(([term, def], i) => (
            <div key={term}>
              <dt className="font-mono text-xs tracking-widest text-muted-foreground">
                {term}
              </dt>
              {/* ⚠ The BOARD row was dead text naming a part you then had to go
                  hunt for. The AliExpress URL already existed in the codebase —
                  it was only reachable as step 1's link, three sections away. */}
              <dd className="mt-2 font-mono text-sm text-foreground">
                {i === 0 ? (
                  <a
                    href={BOARD}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary underline underline-offset-4 hover:opacity-80"
                  >
                    {def}
                  </a>
                ) : (
                  def
                )}
              </dd>
            </div>
          ))}
        </dl>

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

          {/* ⚠ HOW it would work. A roadmap without a mechanism is a wish, and
              this section's whole credibility is that it does not oversell.
              The constraint ships WITH the promise on purpose: a limitation
              named up front is information; the same one discovered later is a
              broken promise. */}
          <div className="mt-8 max-w-2xl rounded-lg border border-border bg-card p-6">
            <h3 className="font-mono text-sm font-bold text-primary">
              {t.features.nextHowTitle}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {t.features.nextHowBody}
            </p>
            <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground/80">
              {t.features.nextHowCaveat}
            </p>

            <DuelDiagram
              noServer={t.features.duelNoServer}
              notBuilt={t.features.duelNotBuilt}
            />
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {t.features.next.map((f, i) => (
              <article
                key={f.title}
                className="rounded-lg border border-dashed border-border bg-transparent p-6"
              >
                <div className="flex items-center justify-between">
                  {(() => { const I = NEXT_ICONS[i]; return <I className="size-5 text-muted-foreground" aria-hidden="true" /> })()}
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
            ))}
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
