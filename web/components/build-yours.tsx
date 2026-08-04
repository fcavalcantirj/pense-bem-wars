'use client'

import { useEffect, useState } from 'react'
import { Cpu, Download, Gamepad2 } from 'lucide-react'
import { useLang } from '@/lib/i18n'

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
const COUNT_API = 'https://api.pense-bem-wars.com/hello'

/* ⚠ Icons and links here, copy in lib/i18n.tsx — indexed together. */
const STEP_ICONS = [Cpu, Download, Gamepad2]
const STEP_LINKS = [BOARD, REPO, BOOKS]

/**
 * ⚠ Degrades to an em dash — never an error, never a spinner that hangs. Any
 * failure at all (offline, CORS, timeout, malformed body) is the same outcome:
 * we do not know, so we say so.
 *
 * ⚠ The wording is "boards that said hello", never "users". The endpoint stores
 * a random per-board UUID and nothing else, and the number is spoofable with one
 * curl — calling it a user count would claim something nobody measured.
 */
function BoardCount() {
  const { t } = useLang()
  const [count, setCount] = useState<number | null>(null)
  const [split, setSplit] = useState<{ official: number; community: number } | null>(null)

  useEffect(() => {
    const ctrl = new AbortController()
    const kill = setTimeout(() => ctrl.abort(), 4000)
    fetch(COUNT_API, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (typeof d?.boards === 'number') setCount(d.boards)
        // ⚠ RENDER ONLY. The server decides which build stamp counts as a
        // release and does the addition; this reads two numbers it was handed.
        // A regex or a sum here would be a second copy of a rule that lives in
        // Go, and it would drift the first time the tag scheme changes — with
        // both ends still showing plausible figures and nothing to notice.
        if (typeof d?.official === 'number' && typeof d?.community === 'number') {
          setSplit({ official: d.official, community: d.community })
        }
      })
      .catch(() => {})
      .finally(() => clearTimeout(kill))
    return () => {
      clearTimeout(kill)
      ctrl.abort()
    }
  }, [])

  return (
    <div className="text-right">
      <p className="font-mono text-xs text-muted-foreground">
        <span className="text-primary">{count === null ? '—' : count}</span>{' '}
        {count === 1 ? t.build.boardsOne : t.build.boardsMany}
      </p>
      {/* Absent until the split arrives — never a zero standing in for unknown. */}
      {split && (
        <p className="mt-1 font-mono text-[0.65rem] text-muted-foreground/70">
          {t.build.buildsSplit(split.official, split.community)}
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
            <BoardCount />
          </div>
        </div>
      </div>
    </section>
  )
}
