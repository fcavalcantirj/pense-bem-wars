// Command hello is the entire Pense Bem Wars backend.
//
// ⚠ IT COUNTS BOARDS. IT DOES NOTHING ELSE, AND THAT IS THE DESIGN.
//
// This service exists to answer exactly one question: how many people bought a
// board, flashed it, and switched it on? That number is one half of a gate set
// before publishing (50 GitHub stars + 5 boards that called home). Below the
// gate, the multiplayer follow-up does not get built.
//
// ⚠ THE CRACK THIS OPENS, NAMED SO IT STAYS SHUT.
// The original constraint on this project was "no server, at all". It was
// relaxed on purpose to make the device half of that gate measurable rather
// than self-reported. The predictable failure is incremental: "just a counter"
// becomes "just a message" becomes a duel protocol becomes a game backend. So:
//
//   - ONE route. /hello. If a second route appears, this file is wrong.
//   - No game state, no scores, no profiles, no nicknames, no sessions.
//   - No timestamps. A time series of when each board powers on is a
//     behavioural log of a person's evenings. We do not want it and we do not
//     keep it.
//   - No IP addresses. nginx does rate limiting; nothing lands here.
//
// ⚠ THE COUNT IS SPOOFABLE. `boards` counts anything well-formed, and one curl
// still moves it — that is accepted, and every surface that shows it must say
// "boards that said hello", never "users".
//
// `signed` is the number beside it that a drive-by cannot move: it counts the
// boards that proved knowledge of a key. See sign.go for what that does and does
// not buy.
//
// ⚠ THE KEY IS NOT PUBLISHED, and the consequence is awkward enough to be worth
// stating rather than glossing: a STRANGER'S SELF-BUILT BOARD REPORTS UNSIGNED,
// exactly like a forged row does. So `signed` counts boards this project's
// author flashed, and it cannot separate a real stranger from a forgery.
//
// The axis that CAN say something about strangers is the build stamp — see
// builds.go. `git describe` produced it on a real build; a forger had to decide
// to type something. That is evidence about a population, never proof about a row.
//
// Storage is an append-only text file: one accepted UUID per line, with the
// build stamp it first reported and whether it has ever signed. Not a database
// — deliberately. The most minimal store is the one hardest to quietly grow
// into a game server.
package main

import (
	"bufio"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"os"
	"regexp"
	"strings"
	"sync"
	"time"
)

const (
	// maxBody caps the request body. The real payload is ~90 bytes; anything
	// larger is not our firmware.
	maxBody = 512

	// maxVersionLen bounds the build stamp we are willing to write to disk.
	// `git describe --always --dirty` output is short; this is generous.
	maxVersionLen = 64
)

// uuidRe is deliberately strict: the firmware generates a lowercase v4 UUID and
// nothing else is accepted. A loose parser here means the file fills with
// whatever anyone feels like posting, and then the count means even less than
// its already-modest claim.
var uuidRe = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`)

// versionRe bounds the build stamp to the shape git describe produces.
var versionRe = regexp.MustCompile(`^[A-Za-z0-9._\-]+$`)

// allowedOrigins is the CORS allowlist for the browser that renders the count.
//
// ⚠ A FIXED SET, NEVER AN ECHO OF THE REQUEST. This response is cached by nginx
// and shared between visitors, so echoing $http_origin would hand one visitor's
// origin to the next. The scheme is part of the match: http:// is not the site.
//
// ⚠ AND IT PROTECTS NOTHING. CORS is enforced by browsers. It stops another
// website's JavaScript from reading this; it does not stop curl, a server-side
// fetch, or an extension — and the number is rendered on a public page anyway.
// Hygiene, not access control. Do not let this line get promoted in the retelling.
var allowedOrigins = map[string]bool{
	"https://pense-bem-wars.com":     true,
	"https://www.pense-bem-wars.com": true,
}

type hello struct {
	ID string `json:"id"`
	V  string `json:"v"`
}

// store is the whole persistence layer: a set in memory, an append-only file on
// disk. The file IS the set — a UUID is written on first sight, and at most once
// more if it later proves a signature — so it never grows with repeat boots and
// needs no compaction.
type store struct {
	mu sync.Mutex
	// seen maps a board to whether it has EVER arrived correctly signed.
	seen map[string]bool
	// stamps maps a board to the build stamp on its LAST accepted row. It was
	// always written to disk and never read back; builds.go turns it into the
	// only signal this service has about how STRANGERS built their firmware.
	stamps map[string]string
	f      *os.File
}

func openStore(path string) (*store, error) {
	s := &store{seen: make(map[string]bool), stamps: make(map[string]string)}

	// Load whatever is already on disk. A missing file is a first run, not an
	// error; anything else is fatal, because starting with a silently empty set
	// would double-count every board that ever reported.
	existing, err := os.Open(path)
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, err
	}
	if err == nil {
		sc := bufio.NewScanner(existing)
		for sc.Scan() {
			// ⚠ IDENTITY IS THE FIRST FIELD AND ONLY THE FIRST FIELD, so a
			// two-column row written before signing existed still loads. The
			// row already on the live box is one of those.
			fields := strings.Split(strings.TrimSpace(sc.Text()), "\t")
			id := fields[0]
			if !uuidRe.MatchString(id) {
				continue
			}
			// ⚠ LAST LINE WINS. That is what lets an already-stored board be
			// upgraded to signed by appending, rather than rewriting a file
			// whose whole virtue is that it is append-only.
			signed := len(fields) > 2 && fields[2] == "1"
			s.seen[id] = s.seen[id] || signed
			// Last line wins for the stamp too, so a board that later reports a
			// newer build is counted under the newer one.
			if len(fields) > 1 {
				s.stamps[id] = fields[1]
			}
		}
		cerr := sc.Err()
		existing.Close()
		if cerr != nil {
			return nil, cerr
		}
	}

	f, err := os.OpenFile(path, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o600)
	if err != nil {
		return nil, err
	}
	s.f = f
	return s, nil
}

// add records a board. Returns true if this UUID had never been seen.
//
// ⚠ THE SIGNED FLAG IS A ONE-WAY LATCH, and it writes a second line when it
// flips. Without that, a board already in the file could never become signed —
// dedup means it never writes again — so the live board, stored before signing
// existed, would sit unsigned forever with a perfectly working key, and the one
// number the gate can trust would be dead on arrival.
func (s *store) add(id, version string, signed bool) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	prevSigned, known := s.seen[id]
	prevStamp := s.stamps[id]

	// ⚠ THE BUILD STAMP MUST BE ABLE TO CHANGE. The earlier version of this
	// guard stopped at `known && (prevSigned || !signed)`, so a board that had
	// already signed was frozen at whatever build it happened to be running:
	// reflashing it to a tagged release changed the device and could never
	// change the number. `official` was unreachable by construction, and from
	// outside that reads as "nobody uses the release" rather than "the server
	// refuses to notice". A firmware update is the most ordinary event this
	// counter will ever see and it was the one case it could not record.
	//
	// So there are three things worth writing: a new board, a board proving a
	// signature for the first time, and a board reporting a build it has not
	// reported before. Everything else — a plain reboot on the same firmware —
	// still writes nothing, or the append-only file would grow on every power
	// cycle.
	if known && (prevSigned || !signed) && prevStamp == version {
		return false, nil
	}

	// ⚠ THE LATCH IS ONE-WAY, and this line is load-bearing again. It was
	// removed once as provably unreachable — true at the time, because the only
	// rows that got here were new boards and unsigned-to-signed upgrades, both
	// with prevSigned false. Allowing a stamp change reopens the path: a board
	// that signed yesterday and reports a new build unsigned today now reaches
	// here with prevSigned true, and a plain assignment would silently un-sign
	// it. Widening a guard can make dead code live; the deletion was correct
	// then and would be a bug now.
	latched := signed || prevSigned

	flag := "0"
	if latched {
		flag = "1"
	}
	if _, err := s.f.WriteString(id + "\t" + version + "\t" + flag + "\n"); err != nil {
		return false, err
	}
	// fsync: a board reports once per boot and may never report again. Losing
	// the write to a power cut means losing that board from the count forever.
	if err := s.f.Sync(); err != nil {
		return false, err
	}
	s.seen[id] = latched
	s.stamps[id] = version
	return !known, nil
}

func (s *store) count() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return len(s.seen)
}

func (s *store) signedCount() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	n := 0
	for _, signed := range s.seen {
		if signed {
			n++
		}
	}
	return n
}

func (s *store) Close() error { return s.f.Close() }

// cors sets the allowlisted origin header, if the caller sent one we serve.
func cors(w http.ResponseWriter, r *http.Request) {
	// Vary is not optional here: the response body is identical but the header
	// is not, and this sits behind a shared proxy cache.
	w.Header().Set("Vary", "Origin")
	if origin := r.Header.Get("Origin"); allowedOrigins[origin] {
		w.Header().Set("Access-Control-Allow-Origin", origin)
	}
}

func handler(s *store, v *verifier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// ⚠ ONE ROUTE. Everything else is a 404, and a test pins that.
		if r.URL.Path != "/hello" {
			http.NotFound(w, r)
			return
		}

		cors(w, r)

		switch r.Method {
		case http.MethodGet:
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("Cache-Control", "public, max-age=30")
			official, community := s.officialAndCommunity()
			json.NewEncoder(w).Encode(map[string]any{
				"boards":    s.count(),
				"signed":    s.signedCount(),
				"builds":    s.builds(),
				"official":  official,
				"community": community,
			})

		case http.MethodPost:
			var h hello
			body, err := io.ReadAll(io.LimitReader(r.Body, maxBody+1))
			if err != nil || len(body) > maxBody {
				http.Error(w, "payload too large", http.StatusRequestEntityTooLarge)
				return
			}
			if err := json.Unmarshal(body, &h); err != nil {
				http.Error(w, "bad json", http.StatusBadRequest)
				return
			}
			if !uuidRe.MatchString(h.ID) {
				http.Error(w, "bad id", http.StatusBadRequest)
				return
			}
			if len(h.V) > maxVersionLen || !versionRe.MatchString(h.V) {
				http.Error(w, "bad version", http.StatusBadRequest)
				return
			}

			// ⚠ SHAPE IS CHECKED BEFORE THE KEY IS, and the order is
			// observable. Rubbish answers 400 even in require mode; answering
			// 401 would tell a prober the body was fine and only the key was
			// missing, which is half the work done for them.
			signed := v.valid(body, r.Header.Get(signHeader))
			if !signed && v.mode == modeRequire {
				// ⚠ ONE MESSAGE FOR "missing" AND "wrong" ALIKE. Two would say
				// which half to keep working on.
				http.Error(w, "unauthorized", http.StatusUnauthorized)
				return
			}

			if _, err := s.add(h.ID, h.V, signed); err != nil {
				log.Printf("write failed: %v", err)
				http.Error(w, "storage", http.StatusInternalServerError)
				return
			}
			// 204 either way. A board learning whether it was the first to
			// report is information it has no use for.
			w.WriteHeader(http.StatusNoContent)

		case http.MethodOptions:
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", signHeader+", Content-Type")
			w.WriteHeader(http.StatusNoContent)

		default:
			w.Header().Set("Allow", "GET, POST, OPTIONS")
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		}
	}
}

func env(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func main() {
	// Binds loopback by default: nginx terminates TLS and does rate limiting,
	// and this process should never be reachable directly.
	addr := env("HELLO_ADDR", "127.0.0.1:8899")
	path := env("HELLO_STORE", "boards.tsv")

	mode, err := parseMode(os.Getenv("HELLO_HMAC_MODE"))
	if err != nil {
		log.Fatalf("bad config: %v", err)
	}
	// ⚠ FAIL FAST ON A MISSING KEY. Starting anyway would answer 200 to
	// everything and mark every board unsigned, so `signed` would read 0 and
	// the honest reading of that is "every board out there is forged". A typo
	// in an env file must stop the service, not invert a number silently.
	v, err := newVerifier(os.Getenv("HELLO_HMAC_KEY"), mode)
	if err != nil {
		log.Fatalf("bad config: %v", err)
	}

	s, err := openStore(path)
	if err != nil {
		log.Fatalf("cannot open store %q: %v", path, err)
	}
	defer s.Close()

	log.Printf("hello: listening on %s, store %s, %d boards known (%d signed), hmac mode %s",
		addr, path, s.count(), s.signedCount(), mode)

	srv := &http.Server{
		Addr:              addr,
		Handler:           handler(s, v),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      10 * time.Second,
		IdleTimeout:       30 * time.Second,
	}
	log.Fatal(srv.ListenAndServe())
}
