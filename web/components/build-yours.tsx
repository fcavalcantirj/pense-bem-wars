'use client'

import { useEffect, useState } from 'react'
import { Cpu, Download, Gamepad2 } from 'lucide-react'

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

const STEPS = [
  {
    icon: Cpu,
    n: '01',
    title: 'Get a board',
    body: 'A LilyGO T-Display V1.1, around US$15 anywhere. No wiring — it already has the screen, two buttons and a LiPo charger.',
    href: BOARD,
    label: 'find one',
  },
  {
    icon: Download,
    n: '02',
    title: 'Flash it',
    body: 'One command. Or paste a prompt into Claude Code and let it do the whole setup for you.',
    href: REPO,
    label: 'the repo',
  },
  {
    icon: Gamepad2,
    n: '03',
    title: 'Play',
    body: 'Open a real printed book, type its three-digit code, answer thirty questions. The books are free.',
    href: BOOKS,
    label: 'get the books',
  },
]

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
  const [count, setCount] = useState<number | null>(null)

  useEffect(() => {
    const ctrl = new AbortController()
    const kill = setTimeout(() => ctrl.abort(), 4000)
    fetch(COUNT_API, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (typeof d?.boards === 'number') setCount(d.boards)
      })
      .catch(() => {})
      .finally(() => clearTimeout(kill))
    return () => {
      clearTimeout(kill)
      ctrl.abort()
    }
  }, [])

  return (
    <p className="font-mono text-xs text-muted-foreground">
      <span className="text-primary">{count === null ? '—' : count}</span>{' '}
      {count === 1 ? 'board has said hello' : 'boards have said hello'}
    </p>
  )
}

export default function BuildYours() {
  return (
    <section id="build" className="border-t border-border px-6 py-24 md:px-12">
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-xs tracking-[0.3em] text-primary">
          {'// 100% OPEN SOURCE — BUILD IT YOURSELF'}
        </p>
        <h2 className="mt-4 text-balance font-mono text-3xl font-bold tracking-tight md:text-5xl">
          BUILD YOURS
        </h2>
        <p className="mt-6 max-w-lg text-pretty leading-relaxed text-muted-foreground">
          Nothing is for sale here and there is nothing to sign up for. Everyone
          builds their own: grab a US$15 board, flash the code, and it is yours.
        </p>

        <ol className="mt-12 grid gap-6 sm:grid-cols-3">
          {STEPS.map((s) => (
            <li
              key={s.n}
              className="rounded-lg border border-border bg-card p-6 transition-colors hover:border-primary/50"
            >
              <div className="flex items-center justify-between">
                <s.icon className="size-5 text-primary" aria-hidden="true" />
                <span className="font-mono text-xs text-muted-foreground">
                  {s.n}
                </span>
              </div>
              <h3 className="mt-5 font-mono text-base font-bold">{s.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {s.body}
              </p>
              <a
                href={s.href}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-block font-mono text-xs text-primary underline underline-offset-4 hover:opacity-80"
              >
                {s.label} →
              </a>
            </li>
          ))}
        </ol>

        <div className="mt-12 flex flex-col gap-6 border-t border-border pt-10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-sm">
              Multiplayer is next —{' '}
              <a
                href={REPO}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline underline-offset-4 hover:opacity-80"
              >
                star the repo
              </a>{' '}
              if you want it.
            </p>
            <p className="mt-2 font-mono text-xs text-muted-foreground">
              That star is the vote. Nothing gets built for an audience of zero.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:items-end">
            <a
              href={COFFEE}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center rounded-md border border-border bg-secondary/60 px-5 py-3 font-mono text-sm text-secondary-foreground transition-colors hover:bg-secondary"
            >
              ☕ buy me a coffee — never required, nothing is owed
            </a>
            <BoardCount />
          </div>
        </div>
      </div>
    </section>
  )
}
