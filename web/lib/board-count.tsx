'use client'

/**
 * board-count.tsx — ONE fetch of the counter, shared by everything that shows it.
 *
 * ⚠ WHY A PROVIDER FOR ONE SMALL NUMBER. Two components render it now (the fixed
 * header and the stat block), and two `useEffect` fetches would mean two requests
 * per visitor against a single small box — on the day traffic actually arrives,
 * which is the one day it matters. nginx caches for 30s, so the cost is not the
 * upstream work; it is that doubling request volume for a cosmetic reason is the
 * kind of decision nobody revisits.
 *
 * ⚠ EVERY FAILURE IS THE SAME OUTCOME: `loaded` stays false and the UI shows an
 * em dash. Offline, CORS, timeout, malformed body, a 500 — we do not know, so we
 * say so. Never a spinner that hangs, and never a 0 standing in for unknown: a
 * confident zero on a page whose whole point is "has anyone built one" is worse
 * than an honest blank.
 *
 * ⚠ NO ARITHMETIC HERE. `official` and `community` arrive already computed —
 * which stamp counts as a release, and which side `unrecognised` belongs to, are
 * decisions that live in Go. A sum in this file would be a second copy of a rule
 * that would drift silently, with both ends still rendering plausible numbers.
 */

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

const COUNT_API = 'https://api.pense-bem-wars.com/hello'

export type BoardCount = {
  boards: number | null
  official: number | null
  community: number | null
  loaded: boolean
}

const empty: BoardCount = { boards: null, official: null, community: null, loaded: false }

const Ctx = createContext<BoardCount>(empty)

export function useBoardCount() {
  return useContext(Ctx)
}

export function BoardCountProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BoardCount>(empty)

  useEffect(() => {
    const ctrl = new AbortController()
    const kill = setTimeout(() => ctrl.abort(), 4000)

    fetch(COUNT_API, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        // ⚠ Every field checked before use. A partial response must degrade to
        // the em dash, not render "undefined" — which reads as a broken page
        // rather than an unknown number.
        if (
          typeof d?.boards === 'number' &&
          typeof d?.official === 'number' &&
          typeof d?.community === 'number'
        ) {
          setState({
            boards: d.boards,
            official: d.official,
            community: d.community,
            loaded: true,
          })
        }
      })
      .catch(() => {})
      .finally(() => clearTimeout(kill))

    return () => {
      clearTimeout(kill)
      ctrl.abort()
    }
  }, [])

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>
}
