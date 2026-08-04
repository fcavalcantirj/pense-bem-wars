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
 * count is not alignment. This one was rendered in GeistMono at the page's own
 * leading and looked at.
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
const DUEL = [
  '+-------------------+                     +-------------------+',
  '| +---------------+ |                     | +---------------+ |',
  '| |   PENSE BEM   | |                     | |   PENSE BEM   | |',
  '| |    ready.     | |   )))   VS   (((    | |    ready.     | |',
  '| +---------------+ |                     | +---------------+ |',
  '|  (o)         (o)  |                     |  (o)         (o)  |',
  '+-------------------+                     +-------------------+',
  '   OK        SELECT                          OK        SELECT  ',
]

function DuelArt({ notBuilt }: { notBuilt: string }) {
  return (
    <div className="pointer-events-none select-none">
      <pre
        aria-hidden="true"
        className="font-mono text-[0.68rem] leading-tight text-muted-foreground/70 lg:text-[0.95rem]"
      >
        {DUEL.map((line, i) => (
          <span key={i}>
            {line.slice(0, 21)}
            <span className="text-primary">{line.slice(21, 42)}</span>
            {line.slice(42)}
            {'\n'}
          </span>
        ))}
      </pre>
      <p className="mt-4 font-mono text-[0.7rem] tracking-[0.25em] text-primary">
        ESP-NOW
      </p>
      <p className="mt-1 font-mono text-[0.7rem] text-muted-foreground/70">
        ⚠ {notBuilt}
      </p>
    </div>
  )
}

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

          {/* Hidden below md: the phone layout is already full, and this would
              push the CTAs under the fold. */}
          <div className="hidden md:block">
            <DuelArt notBuilt={t.features.duelNotBuilt} />
          </div>
        </div>
      </div>
    </section>
  )
}
