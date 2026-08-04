import { WifiOff, Binary, CircleDot, BookOpen, Swords, Sprout, Trophy } from 'lucide-react'

const REPO = 'https://github.com/fcavalcantirj/pense-bem-esp32'

/* ⚠ NOTHING IN THIS LIST EXISTS. It is kept separate from the cards above, in
   dashed boxes, each badged "not built" — because an earlier version of this
   page listed duels, a pet and leaderboards beside "offline-first" in one grid,
   in the present tense, as if you could buy them. A feature moves up only when
   it is built. */
const NEXT = [
  {
    icon: Swords,
    title: 'War Mode duels',
    body: 'Same-room head-to-head. Press together, count down, fastest brain wins.',
  },
  {
    icon: Sprout,
    title: 'A pet that learns with you',
    body: 'Answer right and your companion grows. It never dies and never punishes.',
  },
  {
    icon: Trophy,
    title: 'Leaderboards',
    body: 'Pseudonymous and opt-in. Offline play stays anonymous — always.',
  },
]

const FEATURES = [
  {
    icon: WifiOff,
    code: 'SYS.01',
    title: 'Offline-first, always',
    body: 'No accounts, no loading screens. Every question and every answer is computed on the device. The internet is optional.',
  },
  {
    icon: Binary,
    code: 'SYS.02',
    title: '14,850 answers, none stored',
    body: 'The original ran on 128 bytes of RAM — too little to hold the answers, so it derived them. Two constants, six lines of arithmetic, 99 books.',
  },
  {
    icon: CircleDot,
    code: 'SYS.03',
    title: 'Two buttons, no wiring',
    body: 'The board already has the screen, the buttons and a battery charger. Nothing to solder. One command to flash it.',
  },
  {
    icon: BookOpen,
    code: 'SYS.04',
    title: 'Real printed books',
    body: 'It plays against the actual 1988 activity books, preserved and free to download. Paper is still part of the game.',
  },
]

export default function Features() {
  return (
    <section id="features" className="border-t border-border px-6 py-24 md:px-12">
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-xs tracking-[0.3em] text-primary">
          {'// WHAT SHIPS TODAY'}
        </p>
        <h2 className="mt-4 max-w-xl text-balance font-mono text-3xl font-bold tracking-tight md:text-4xl">
          A 1980s ICON. A 2020s MACHINE.
        </h2>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <article
              key={f.code}
              className="group rounded-lg border border-border bg-card p-6 transition-colors hover:border-primary/50"
            >
              <div className="flex items-center justify-between">
                <f.icon className="size-5 text-primary" aria-hidden="true" />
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
          {[
            ['BOARD', 'LilyGO T-Display V1.1 (ESP32)'],
            ['STORAGE', '0 answers stored · 14,850 derived'],
            ['BOOKS', '99 · free from Datassette'],
            ['COST', '~US$15 board · code is free'],
          ].map(([term, def]) => (
            <div key={term}>
              <dt className="font-mono text-xs tracking-widest text-muted-foreground">
                {term}
              </dt>
              <dd className="mt-2 font-mono text-sm text-foreground">{def}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-24 border-t border-dashed border-border pt-16">
          <p className="font-mono text-xs tracking-[0.3em] text-muted-foreground">
            {'// NOT BUILT YET'}
          </p>
          <h2 className="mt-4 max-w-2xl text-balance font-mono text-2xl font-bold tracking-tight md:text-3xl">
            {"WHAT'S NEXT — IF ENOUGH PEOPLE WANT IT"}
          </h2>
          <p className="mt-4 max-w-lg text-pretty text-sm leading-relaxed text-muted-foreground">
            None of this exists. It gets built if enough people want it, and not
            otherwise — so the vote is a star on the repo.
          </p>

          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {NEXT.map((f) => (
              <article
                key={f.title}
                className="rounded-lg border border-dashed border-border bg-transparent p-6"
              >
                <div className="flex items-center justify-between">
                  <f.icon className="size-5 text-muted-foreground" aria-hidden="true" />
                  <span className="rounded border border-border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    not built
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
            ★ star the repo — that is the vote
          </a>
        </div>
      </div>
    </section>
  )
}
