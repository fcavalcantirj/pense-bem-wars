# SPEC — the counter API

One service, one route. This file is the contract; code comes after it.

Base: `http://api.pense-bem-wars.com` (plain HTTP is load-bearing — the boards
cannot afford TLS) and `https://api.pense-bem-wars.com` (the website's browser
fetch uses this).

---

## Why there is a signature at all

The count is half of a gate: 50 GitHub stars **and** 5 devices that called home.
Under the gate the multiplayer follow-up does not get built, so the number is a
real decision input and poisoning it has a real consequence.

Before this spec, `POST /hello` accepted any well-formed UUID from anybody. At
the vhost's `rate=6r/m` per IP that is **6 fake boards a minute from one
address** — the gate is 5, so a fifty-second shell loop cleared it.

⚠ **A SHARED SECRET IN PUBLIC FIRMWARE IS NOT SECRET, AND NO AMOUNT OF DESIGN
FIXES THAT.** The firmware repo is public so strangers can build boards, and the
gate counts *their* boards. Any credential a stranger's build needs is a
credential an attacker can read. That is information theory, not a gap to close.

⚠ **AND THERE IS NO HARDWARE ESCAPE ON THIS BOARD.** The only device-unique
value on a classic ESP32 is the factory eFuse **base MAC** — `ESP.getEfuseMac()`
is literally `esp_efuse_mac_get_default()`. A MAC is broadcast in every WiFi
frame, so it identifies without authenticating; `hello-test/run.sh` stage 3
already greps for it and fails the build; and the device's own disclosure screen
promises it is never sent. The eFuse-backed HMAC peripheral that *would* give a
hardware root of trust does not exist on this silicon (`esp_hmac.h` is absent
from the whole esp32 3.3.10 toolchain — it starts at S2/S3/C3).

So the signature does exactly one honest job: **it separates "a request that
proved knowledge of the key" from "a request that did not."** It is not an
access gate by default, because rejecting unsigned requests would reject every
stranger's self-built board and freeze the gate at 1 forever — a wrong-negative
that costs the whole project for a false reason.

---

## `GET /hello`

Returns the count. Public, cacheable, no credentials.

**Response 200** `application/json`

```json
{"boards": 17, "signed": 1,
 "builds": {"release": 12, "source": 4, "modified": 1, "unrecognised": 0}}
```

| Field | Meaning |
|---|---|
| `boards` | Distinct UUIDs ever accepted. **"boards that said hello", never "users".** Spoofable by anyone. |
| `signed` | Of those, how many arrived with a valid signature at least once. Not forgeable without the key — and ⚠ **the key is NOT published**, so this counts only boards flashed by the project author. A stranger's self-built board reports unsigned and **is still counted** in `boards`. |
| `builds` | How the counted boards were built, from the `v` stamp they reported. |

### The `builds` breakdown

The stamp comes from `build.sh`, which runs
`git describe --always --dirty --tags` and falls back to `nogit`. The server
classifies; **clients never do** — which shape counts as a release is domain
logic, and a copy of that rule in a frontend would drift the first time the tag
scheme changes.

| bucket | stamp shape | meaning |
|---|---|---|
| `release` | `v1.0.0` | flashed a tagged release, unmodified |
| `source` | `v1.0.0-3-gabc123`, a bare commit sha, or `nogit` | built from source legitimately. ⚠ `nogit` belongs here: it is what a **tarball build** produces, and those are honest builds |
| `modified` | anything ending `-dirty` | built with local edits |
| `unrecognised` | anything else | not a shape this project emits |

⚠ **`unrecognised` does NOT mean forged, and must never be labelled so.** The
endpoint accepts any `[A-Za-z0-9._-]{1,64}`, and a future build system could
legitimately produce something new. It is a hint, not a verdict.

⚠ **The buckets always sum to `boards`.** Test-pinned. A classifier with a hole
would silently drop boards from the breakdown and publish numbers that do not add
up.

⚠ **This is statistical evidence about a population, never proof about a row.**
The stamp is a string the client chooses — anyone can send `v1.0.0`. What it
gives is shape: a flood shows up as one stamp repeated, or a spike in
`unrecognised`. It never rejects a request and it never authenticates one.

`Cache-Control: public, max-age=30`. nginx caches it for 30 s, so upstream load
is bounded regardless of traffic.

**CORS:** `Access-Control-Allow-Origin` is a fixed allowlist, not an echo of the
request's `Origin` — an echoed value behind a shared proxy cache serves one
visitor's origin to the next. Allowed: `https://pense-bem-wars.com`,
`https://www.pense-bem-wars.com`.

⚠ **CORS is a browser policy and stops nothing else.** It prevents another
*website's JavaScript* from reading this in a browser. It does not stop `curl`,
a server-side fetch, or an extension. The count is rendered on a public page, so
the number is public by construction; narrowing CORS is hygiene, not access
control, and must never be described as the latter.

---

## `POST /hello`

The board reports itself, once per boot.

**Request** `application/json`, body ≤ 512 bytes

```json
{"id": "3f2504e0-4f89-41d3-9a0c-0305e82c3301", "v": "a1b2c3d"}
```

| Field | Rule |
|---|---|
| `id` | Canonical **lowercase v4 UUID**, generated on-device. Never a MAC. |
| `v` | Build stamp, `[A-Za-z0-9._-]{1,64}`. A tab or newline would forge a row. |

**Header** `X-PB-Sign: <64 lowercase hex chars>` — optional on the wire, meaning
below.

```
X-PB-Sign = hex( HMAC-SHA256( key, <the exact request body bytes> ) )
```

⚠ **The signature covers the RAW BODY, not a re-serialised form.** Signing a
canonicalised structure means client and server must agree on a canonicalisation
forever; signing the bytes that were actually sent cannot drift.

⚠ **Replay is harmless here and is not defended against.** Replaying a captured
body re-sends a UUID that is already counted, and dedup makes it a no-op. A
*new* board needs a *new* signature, which needs the key. A nonce would add a
failure mode (clock skew on a device with no RTC) to solve nothing.

**Responses**

| Code | When |
|---|---|
| `204` | Accepted. Returned whether or not the board was new — a board learning it was first has no use for that. |
| `400` | Malformed JSON, bad `id`, or bad `v`. |
| `401` | `HELLO_HMAC_MODE=require` and the signature was missing or wrong. |
| `413` | Body over 512 bytes. |
| `500` | The write failed. |

⚠ **`401` never distinguishes "missing" from "wrong".** Two different messages
would tell a prober which half to work on.

---

## Signature modes

Server-side, `HELLO_HMAC_MODE`. Changing it is an env edit and a restart — **no
reflash, ever.**

| Mode | Unsigned POST | Use |
|---|---|---|
| `mark` **(default)** | Accepted, recorded as unsigned | Strangers' boards count; forgery cannot touch `signed`. |
| `require` | `401`, nothing stored | Only keyed boards count at all. ⚠ Freezes the gate if strangers lack the key. |
| `off` | Accepted, signatures ignored | Escape hatch if signing is ever broken in the field. |

A **valid** signature is always honoured in every mode, so flipping the mode can
never invalidate a board that was already counted.

---

## Configuration

| Env | Default | Notes |
|---|---|---|
| `HELLO_ADDR` | `127.0.0.1:8899` | Loopback. nginx terminates TLS and rate-limits. |
| `HELLO_STORE` | `boards.tsv` | Append-only. |
| `HELLO_HMAC_KEY` | *(none)* | The secret. **Never in git.** |
| `HELLO_HMAC_MODE` | `mark` | `mark` \| `require` \| `off` |

⚠ **The service refuses to start** if `HELLO_HMAC_MODE` is `mark` or `require`
and `HELLO_HMAC_KEY` is empty. Starting anyway would mark every board unsigned
(or reject every board) while looking perfectly healthy — a config typo would
silently produce a `signed` count of 0 and read as "everyone is forging."

---

## Storage

Append-only TSV, one record per line:

```
<uuid>\t<version>\t<0|1 signed>
```

- The loader reads the **first field** for identity, so a legacy two-column row
  written before signing existed still loads. It counts as unsigned.
- **Last line wins** for the signed flag. This is what lets a board already in
  the file *upgrade* from unsigned to signed the first time it POSTs with a
  valid signature — otherwise Felipe's own board, already stored, could never
  become `signed` because dedup means it never writes again.
- A board never writes more than one upgrade line: signed is a one-way latch.

⚠ **No IP addresses. No timestamps.** nginx deliberately does not forward
`X-Forwarded-For`. A time series of when each board powers on is a behavioural
log of a person's evenings.

⚠ **The consequence, stated because it is not free:** with neither, a flood is
**unattributable and irreversible in-band**. The only recovery is an out-of-band
snapshot of `boards.tsv` taken before the fact.

---

## Out of scope, permanently

No second route. No game state, scores, profiles, nicknames or sessions. If a
duel protocol ever needs a server, it is a different service with a different
spec — this one stays a counter.
