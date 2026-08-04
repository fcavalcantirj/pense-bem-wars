# Pense Bem Wars

The site and the board counter for **[Pense Bem · ESP32](https://github.com/fcavalcantirj/pense-bem-esp32)** —
a 1988 Tectoy toy rebuilt on a US$15 board, which derives all 14,850 of its
answers instead of storing them.

- **`web/`** — the landing page (Next.js, bilingual PT/EN). Deployed to Vercel.
  ⚠ **Root Directory must be `web`** — the app is not at the repo root.
- **`server/`** — the board counter. Go, **one route**, `/hello`.

## What the counter is, and what it is not

`POST /hello` records a board; `GET /hello` returns `{"boards":N}`. That is the
entire service. It stores a random UUID the board generated on itself and the
firmware build stamp — no IP addresses, no timestamps, no scores, no answers.

It exists because a gate was set before publishing the toy: **50 GitHub stars and
5 boards actually flashed**. Below it, the multiplayer version does not get built.

⚠ **The count is spoofable with one `curl`.** It is a decision aid, not a metric
worth defending, and every surface that shows it says *boards that said hello* —
never *users*.

⚠ **One route, on purpose.** *"Just a counter"* becomes *"just a message"*
becomes a duel protocol becomes a game backend. `server/main_test.go` pins the
single-route constraint and `server/red-control.sh` proves every guard here can
actually fail — run it before trusting a green suite.

```bash
cd server && go test ./... && bash red-control.sh
cd web    && pnpm install && pnpm build
```

Deploy notes for the counter live in `server/deploy/`.
