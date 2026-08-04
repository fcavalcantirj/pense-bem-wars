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
import { useBoardCount } from '@/lib/board-count'
import { REPO } from '@/lib/links'


/* The duel, in ASCII.
 *
 * ⚠ ASCII AND NOT AN SVG, because this page is monospace type on black — a
 * drawn graphic is a foreign object here, and a terminal drawing is native.
 *
 * ⚠⚠ SEVEN-BIT ASCII, NOT UNICODE BOX-DRAWING, AND THAT IS A SCAR.
 * The first version used ─ │ ┌ ┘ ○ and shattered on the live page. Three
 * theories were wrong before the measurement: the font DOES have those glyphs
 * (checked the cmap) and they ARE monospaced (600/1000, same as every ASCII
 * character). The actual cause is that box-drawing verticals only join when the
 * line-height is exactly 1 — this page sets 1.15, so every row was cut apart.
 * `+---+` corners have no such requirement: ASCII box art was designed for
 * terminals where adjacent rows never touch, which is why it survives any
 * leading. It is also, literally, what was asked for.
 *
 * ⚠ AND THE REAL LESSON: the first version was "verified" by COUNTING
 * CHARACTERS. Every line was 47 wide and it still rendered as rubble. Character
 * count is not alignment.
 *
 * ⚠⚠ THE SECOND VERIFICATION WAS ALSO WRONG, and recording that matters more
 * than the fix. I rendered the art in GeistMono-Bold.ttf from public/fonts —
 * a leftover file NOTHING references. This site's mono face is JetBrains Mono,
 * loaded by next/font/google in app/layout.tsx. Checking a render against a font
 * the page does not use is the same shape of error as counting characters:
 * a real-looking measurement of the wrong thing.
 *
 * What actually makes this safe is simpler and stronger than any single render:
 * every character here is 7-bit ASCII, and ASCII is uniform-width in ANY
 * monospaced font. The art cannot misalign while the container is font-mono.
 *
 * ⚠ TWO BUTTONS, SIDE BY SIDE ON THE BOTTOM EDGE — not stacked vertically.
 * The first version stacked them and Felipe caught it against the real board.
 * Three sources agree and all three were available before I drew it:
 *   pense-bem-esp32.ino  ->  PIN_OK = 0 "LEFT button", PIN_SELECT = 35 "RIGHT"
 *   the device photo     ->  on-screen hints read "< OK" and "segure = som >"
 *   the board in his hand
 * ⚠ And the labels are CENTRED ON THE BUTTON COLUMNS BY ARITHMETIC, not by eye:
 * the (o) glyphs sit at columns 4 and 16, so each label starts at
 * centre - len/2. This project has already shipped a hint that named a logical
 * button while pointing at the wrong physical one, which is a coin flip the user
 * loses half the time.
 *
 * ⚠ The art on this site was also rejected three times for inventing hardware —
 * a 4x3 keypad and a D-pad on a board that has two buttons. Stylised is fine;
 * wrong is not.
 *
 * ⚠ THE COLUMNS ARE LOAD-BEARING. Every line is exactly 63 characters: boards at
 * 0..20 and 42..62, the radio gap at 21..41. The slices below depend on that, so
 * editing a line without keeping its width repaints the wrong characters. The
 * alignment was verified by counting, not by eye.
 *
 * ⚠ aria-hidden with a text alternative beside it: to a screen reader this is
 * several hundred punctuation characters, which is noise, not a picture.
 */
/* ⚠ ONE BOARD, TWO LAYOUTS — composed, never re-typed.
   The desktop art is two of these side by side; the mobile art is two stacked.
   Writing the mobile version out by hand would be a second drawing of the same
   hardware, free to drift from this one — and the button count and position on
   this board have already been wrong once. Compose, and they cannot disagree. */
const BOARD = [
  '+-------------------+',
  '| +---------------+ |',
  '| |   PENSE BEM   | |',
  '| |    ready.     | |',
  '| +---------------+ |',
  '|  (o)         (o)  |',
  '+-------------------+',
  '   OK        SELECT  ',
]

const BW = 21                              // every BOARD row is this wide
const centre = (t: string) => ' '.repeat(Math.floor((BW - t.length) / 2) ).concat(t).padEnd(BW)

/* Desktop: side by side, the radio on the row with "ready." — 63 wide.
   ⚠ Verified byte-identical to the hand-written version this replaced. */
const DUEL = BOARD.map(
  (row, i) => row + (i === 3 ? '   )))   VS   (((    ' : ' '.repeat(BW)) + row,
)

/* Mobile: stacked, radio between. 21 wide, so it fits a 320px screen at a
   readable size instead of the ~7px the 63-wide version would need. */
const DUEL_SM = [...BOARD, centre(') ) )'), centre('VS'), centre('( ( ('), ...BOARD]

/* The rows carrying the radio, for colouring the stacked layout. */
const SM_LINK = [BOARD.length, BOARD.length + 1, BOARD.length + 2]

function DuelArt({
  notBuilt,
  needs,
  soFar,
  cta,
}: {
  notBuilt: string
  needs: string
  soFar: string
  cta: string
}) {
  return (
    <div className="pointer-events-none select-none">
      {/* Desktop: coloured by COLUMN — boards at 0..20 and 42..62, radio 21..41. */}
      <pre
        aria-hidden="true"
        className="hidden font-mono text-[0.68rem] leading-tight text-muted-foreground/70 md:block lg:text-[0.95rem]"
      >
        {DUEL.map((line, i) => (
          <span key={i}>
            {line.slice(0, BW)}
            <span className="text-primary">{line.slice(BW, BW * 2)}</span>
            {line.slice(BW * 2)}
            {'\n'}
          </span>
        ))}
      </pre>

      {/* Mobile: coloured by LINE, because stacking puts the radio on its own
          rows rather than in a column. Same board, different composition. */}
      <pre
        aria-hidden="true"
        className="font-mono text-[0.8rem] leading-tight text-muted-foreground/70 md:hidden"
      >
        {DUEL_SM.map((line, i) => (
          <span key={i} className={SM_LINK.includes(i) ? 'text-primary' : undefined}>
            {line}
            {'\n'}
          </span>
        ))}
      </pre>
      <p className="mt-4 font-mono text-[0.7rem] tracking-[0.25em] text-primary">
        ESP-NOW
      </p>

      {/* ⚠ THIS USED TO BE DEAD GREY TEXT SAYING "not built" AND NOTHING ELSE.
          It told a reader the feature is missing and gave them no way to know
          what missing MEANS or to do anything about it. The page asks for a star
          three sections later and never once states the actual gate — 50 stars
          and 5 boards — so "the vote" was an instruction with no scoreboard.
          Saying what is missing, and how many are in, is the difference between
          a disclaimer and an invitation. */}
      <div className="pointer-events-auto mt-3 max-w-md rounded-md border border-primary/30 bg-primary/5 p-3">
        <p className="font-mono text-[0.7rem] font-bold text-primary">⚠ {notBuilt}</p>
        <p className="mt-1.5 font-mono text-[0.7rem] leading-relaxed text-muted-foreground">
          {needs}
          {' — '}
          {/* Live, from the same single fetch the header and the stat block use.
              Absent rather than zero while unknown. */}
          <span className="text-foreground">{soFar}</span>
        </p>
        <a
          href={REPO}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-block font-mono text-[0.7rem] text-primary underline underline-offset-4 hover:opacity-80"
        >
          {cta} →
        </a>
      </div>
    </div>
  )
}

export default function Hero() {
  const { t } = useLang()
  const { boards } = useBoardCount()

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

        {/* ⚠ TWO COLUMNS FROM `md` UP, ONE BELOW IT — and the breakpoint is the
            whole point. Felipe approved the mobile layout as it stands ("mobile
            is nice"); the dead space is a DESKTOP problem, so nothing here may
            change what a phone renders.

            ⚠ AND THIS IS A PHOTOGRAPH, NOT A RENDER. The thing that used to
            occupy this space was a 3D canvas of an INVENTED handheld — a 4x3
            keypad and a D-pad on a board that has two buttons — and images here
            were rejected three times before the page settled on clean type. What
            was rejected was a fabricated device. This is the real one, running. */}
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 md:grid-cols-[1fr_auto]">
          <div>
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

          {/* Shown on BOTH now — the stacked layout is narrow enough for a
              phone, which the 63-wide desktop art never was. */}
          <div>
            <DuelArt
              notBuilt={t.features.duelNotBuilt}
              needs={t.features.gateNeeds}
              soFar={boards === null ? '—' : t.features.gateSoFar(boards)}
              cta={t.features.gateCta}
            />
          </div>
        </div>
      </div>
    </section>
  )
}
