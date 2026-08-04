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
// ⚠ THE COUNT IS SPOOFABLE WITH ONE curl. That is accepted. It is a decision
// aid for the project's author, not a metric anyone should defend, and every
// surface that shows it must say "boards that said hello", never "users".
//
// Storage is an append-only text file: one accepted UUID per line, with the
// build stamp it first reported. Not a database — deliberately. The most
// minimal store is the one hardest to quietly grow into a game server.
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

type hello struct {
	ID string `json:"id"`
	V  string `json:"v"`
}

// store is the whole persistence layer: a set in memory, an append-only file on
// disk. The file IS the set — a UUID is written exactly once, on first sight —
// so it never grows with repeat boots and needs no compaction.
type store struct {
	mu   sync.Mutex
	seen map[string]struct{}
	f    *os.File
}

func openStore(path string) (*store, error) {
	s := &store{seen: make(map[string]struct{})}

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
			id, _, _ := strings.Cut(strings.TrimSpace(sc.Text()), "\t")
			if uuidRe.MatchString(id) {
				s.seen[id] = struct{}{}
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
func (s *store) add(id, version string) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, dup := s.seen[id]; dup {
		return false, nil
	}
	if _, err := s.f.WriteString(id + "\t" + version + "\n"); err != nil {
		return false, err
	}
	// fsync: a board reports once per boot and may never report again. Losing
	// the write to a power cut means losing that board from the count forever.
	if err := s.f.Sync(); err != nil {
		return false, err
	}
	s.seen[id] = struct{}{}
	return true, nil
}

func (s *store) count() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return len(s.seen)
}

func (s *store) Close() error { return s.f.Close() }

func handler(s *store) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// ⚠ ONE ROUTE. Everything else is a 404, and a test pins that.
		if r.URL.Path != "/hello" {
			http.NotFound(w, r)
			return
		}

		// The count is public and carries no credentials, so a wildcard is
		// honest rather than lax — there is nothing here to protect.
		w.Header().Set("Access-Control-Allow-Origin", "*")

		switch r.Method {
		case http.MethodGet:
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("Cache-Control", "public, max-age=30")
			json.NewEncoder(w).Encode(map[string]int{"boards": s.count()})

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
			if _, err := s.add(h.ID, h.V); err != nil {
				log.Printf("write failed: %v", err)
				http.Error(w, "storage", http.StatusInternalServerError)
				return
			}
			// 204 either way. A board learning whether it was the first to
			// report is information it has no use for.
			w.WriteHeader(http.StatusNoContent)

		case http.MethodOptions:
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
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

	s, err := openStore(path)
	if err != nil {
		log.Fatalf("cannot open store %q: %v", path, err)
	}
	defer s.Close()

	log.Printf("hello: listening on %s, store %s, %d boards known", addr, path, s.count())

	srv := &http.Server{
		Addr:              addr,
		Handler:           handler(s),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      10 * time.Second,
		IdleTimeout:       30 * time.Second,
	}
	log.Fatal(srv.ListenAndServe())
}
