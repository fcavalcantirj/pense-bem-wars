'use client'

import { Cpu, Download, Gamepad2 } from 'lucide-react'
import { useLang } from '@/lib/i18n'
import { useBoardCount } from '@/lib/board-count'

/**
 * ⚠ THIS SECTION USED TO SOLICIT MONEY, AND REPLACING IT CAME BEFORE ALL OTHER
 * WORK. It offered a priced, refundable holding fee on a numbered unit, for a
 * product that does not exist — and its submit handler was a TODO comment, so it
 * could neither take money nor return it. That was the one thing on this page
 * with consequences outside a repository.
 *
 * Nothing is sold here now. Everyone builds their own from a board they source
 * themselves and code that is free. The single outbound money link is a coffee,
 * and it says nothing is owed.
 */

const REPO = 'https://github.com/fcavalcantirj/pense-bem-esp32'
const BOOKS = 'https://datassette.org/livros/pense-bem'
const COFFEE = 'https://buymeacoffee.com/fcavalcantirj'
const BOARD = 'https://www.aliexpress.com/w/wholesale-lilygo-t-display-esp32.html'

/* ⚠ Icons and links here, copy in lib/i18n.tsx — indexed together. */
const STEP_ICONS = [Cpu, Download, Gamepad2]
const STEP_LINKS = [BOARD, REPO, BOOKS]

/**
 * The number this whole project turns on, given the weight it earns.
 *
 * ⚠ IT USED TO BE A FOOTNOTE. It sat after the coffee button at `text-xs`, with
 * the split at `0.65rem` and 70% opacity, as the last thing before the footer —
 * on a page whose central ask is "star the repo, that star is the vote". Felipe
 * saw it on his phone and the word he used was "hidden".
 *
 * ⚠ AND ONE CAUSE WAS A CLASS I ADDED: `text-right` inside a column that is
 * `items-start` on mobile, which right-aligns text in a left-aligned container.
 * On desktop the column is `sm:items-end`, so it looked deliberate there and
 * stranded on a phone. A style bug that only exists at one breakpoint.
 *
 * ⚠ Degrades to an em dash — never a spinner that hangs, never a 0 standing in
 * for unknown. On a page asking "has anyone built one", a confident zero is
 * worse than an honest blank.
 *
 * ⚠ The wording is "boards that said hello", never "users". And "built their
 * own" is not a caveat: the README asks people to build from source, so that is
 * the ordinary path, not a lesser one.
 */
function BoardStat() {
  const { t } = useLang()
  const { boards, official, community, loaded } = useBoardCount()

  return (
    <div className="mt-12 rounded-lg border border-border bg-card px-6 py-8 text-center sm:py-10">
      <p className="font-mono text-[0.7rem] tracking-[0.3em] text-muted-foreground">
        {t.build.statKicker}
      </p>

      {/*
        The hero figure: one per view, display size, and deliberately NOT
        `tabular-nums` — tabular gives every digit the width of a zero, which
        reads loose at this size. Tabular belongs in columns that must align.

        ⚠ min-h reserves the line before the fetch resolves, so the number
        arriving does not jump the page under someone's thumb.
      */}
      <p className="mt-3 flex min-h-[3.5rem] items-center justify-center font-mono text-5xl font-bold leading-none text-primary sm:min-h-[4.5rem] sm:text-6xl">
        {loaded ? boards : '—'}
      </p>

      <p className="mt-3 font-mono text-sm text-muted-foreground">
        {boards === 1 ? t.build.boardsOne : t.build.boardsMany}
      </p>

      {/* Absent until it is known — never zeros standing in for unknown. */}
      {loaded && official !== null && community !== null && (
        <p className="mt-4 border-t border-border pt-4 font-mono text-xs text-muted-foreground">
          {t.build.buildsSplit(official, community)}
        </p>
      )}
    </div>
  )
}

export default function BuildYours() {
  const { t } = useLang()

  return (
    <section id="build" className="border-t border-border px-6 py-24 md:px-12">
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-xs tracking-[0.3em] text-primary">
          {t.build.kicker}
        </p>
        <h2 className="mt-4 text-balance font-mono text-3xl font-bold tracking-tight md:text-5xl">
          {t.build.title}
        </h2>
        <p className="mt-6 max-w-lg text-pretty leading-relaxed text-muted-foreground">
          {t.build.body}
        </p>

        <ol className="mt-12 grid gap-6 sm:grid-cols-3">
          {t.build.steps.map((s, i) => (
            <li
              key={s.title}
              className="rounded-lg border border-border bg-card p-6 transition-colors hover:border-primary/50"
            >
              <div className="flex items-center justify-between">
                {(() => { const I = STEP_ICONS[i]; return <I className="size-5 text-primary" aria-hidden="true" /> })()}
                <span className="font-mono text-xs text-muted-foreground">
                  {String(i + 1).padStart(2, '0')}
                </span>
              </div>
              <h3 className="mt-5 font-mono text-base font-bold">{s.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {s.body}
              </p>
              <a
                href={STEP_LINKS[i]}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-block font-mono text-xs text-primary underline underline-offset-4 hover:opacity-80"
              >
                {s.link} →
              </a>
            </li>
          ))}
        </ol>

        {/* ⚠ ABOVE the ask, not after it. The evidence should motivate the
            request, not trail it as a footnote. */}
        <BoardStat />

        <div className="mt-12 flex flex-col gap-6 border-t border-border pt-10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-sm">
              {t.build.nextLine}{' '}
              <a
                href={REPO}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline underline-offset-4 hover:opacity-80"
              >
                {t.build.nextLink}
              </a>{' '}
              {t.build.nextTail}
            </p>
            <p className="mt-2 font-mono text-xs text-muted-foreground">
              {t.build.nextSub}
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:items-end">
            <a
              href={COFFEE}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center rounded-md border border-border bg-secondary/60 px-5 py-3 font-mono text-sm text-secondary-foreground transition-colors hover:bg-secondary"
            >
              {t.build.coffee}
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
