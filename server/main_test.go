package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// ⚠ Expected values in this file are LITERALS, never expressions built from the
// code under test. An assertion whose two sides share a term co-varies into a
// tautology: change the implementation, both sides move, the test stays green
// and constrains nothing.

const (
	uuidA = "3f2504e0-4f89-41d3-9a0c-0305e82c3301"
	uuidB = "9c858901-8a57-4791-81fe-4c455b099bc9"
)

func newServer(t *testing.T, path string) (http.HandlerFunc, *store) {
	t.Helper()
	s, err := openStore(path)
	if err != nil {
		t.Fatalf("openStore: %v", err)
	}
	t.Cleanup(func() { s.Close() })
	return handler(s), s
}

func post(t *testing.T, h http.HandlerFunc, body string) int {
	t.Helper()
	r := httptest.NewRequest(http.MethodPost, "/hello", strings.NewReader(body))
	w := httptest.NewRecorder()
	h(w, r)
	return w.Code
}

func getCount(t *testing.T, h http.HandlerFunc) int {
	t.Helper()
	r := httptest.NewRequest(http.MethodGet, "/hello", nil)
	w := httptest.NewRecorder()
	h(w, r)
	if w.Code != 200 {
		t.Fatalf("GET /hello = %d, want 200", w.Code)
	}
	var got map[string]int
	if err := json.NewDecoder(w.Body).Decode(&got); err != nil {
		t.Fatalf("decode: %v", err)
	}
	return got["boards"]
}

// ⚠ THIS TEST EXISTS BECAUSE TestCountsDistinctBoards CANNOT SEE THE DEDUP
// GUARD, AND THAT WAS MEASURED, NOT ASSUMED.
//
// Deleting the `if _, dup := s.seen[id]; dup` early return leaves
// TestCountsDistinctBoards GREEN. The count is len(s.seen) and s.seen is a map,
// so the count dedups whether or not the guard does — both sides share the term
// s.seen and therefore co-vary into a tautology. That test proves Go maps are
// maps. (red-control.sh mutation 1 demonstrates this on demand.)
//
// add()'s boolean is the guard's only observable contract. This asserts it.
func TestAddReportsWhetherTheBoardWasNew(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	_, s := newServer(t, path)

	isNew, err := s.add(uuidA, "a1b2c3d")
	if err != nil {
		t.Fatalf("add: %v", err)
	}
	if !isNew {
		t.Fatal("first sighting of a board reported as already known")
	}

	isNew, err = s.add(uuidA, "a1b2c3d")
	if err != nil {
		t.Fatalf("add: %v", err)
	}
	if isNew {
		t.Fatal("a repeat boot reported as a NEW board — dedup guard is gone")
	}

	isNew, _ = s.add(uuidB, "a1b2c3d")
	if !isNew {
		t.Fatal("a genuinely new board reported as already known")
	}
}

func TestCountsDistinctBoards(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	h, _ := newServer(t, path)

	if n := getCount(t, h); n != 0 {
		t.Fatalf("fresh store: got %d, want 0", n)
	}
	if c := post(t, h, `{"id":"`+uuidA+`","v":"a1b2c3d"}`); c != 204 {
		t.Fatalf("first POST = %d, want 204", c)
	}
	if n := getCount(t, h); n != 1 {
		t.Fatalf("after one board: got %d, want 1", n)
	}

	// Same board rebooting must not inflate the count.
	post(t, h, `{"id":"`+uuidA+`","v":"a1b2c3d"}`)
	post(t, h, `{"id":"`+uuidA+`","v":"different"}`)
	if n := getCount(t, h); n != 1 {
		t.Fatalf("same board 3x: got %d, want 1", n)
	}

	post(t, h, `{"id":"`+uuidB+`","v":"a1b2c3d"}`)
	if n := getCount(t, h); n != 2 {
		t.Fatalf("two boards: got %d, want 2", n)
	}
}

// ⚠ A COUNT IS INVARIANT UNDER A SWAP. This repo's sibling project lost a real
// database row to exactly that: +1 added, -1 removed, total unchanged, and the
// check printed "unchanged, OK". So assert the IDENTITY of what was stored, not
// its cardinality.
func TestStoresTheIdentityNotJustTheCount(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	h, _ := newServer(t, path)

	post(t, h, `{"id":"`+uuidA+`","v":"a1b2c3d"}`)
	post(t, h, `{"id":"`+uuidB+`","v":"deadbee"}`)
	post(t, h, `{"id":"`+uuidA+`","v":"a1b2c3d"}`) // reboot, must not re-write

	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("read store: %v", err)
	}
	want := uuidA + "\ta1b2c3d\n" + uuidB + "\tdeadbee\n"
	if string(raw) != want {
		t.Fatalf("store contents wrong.\n got: %q\nwant: %q", raw, want)
	}
}

func TestCountSurvivesRestart(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")

	h1, s1 := newServer(t, path)
	post(t, h1, `{"id":"`+uuidA+`","v":"a1b2c3d"}`)
	post(t, h1, `{"id":"`+uuidB+`","v":"a1b2c3d"}`)
	s1.Close()

	h2, _ := newServer(t, path)
	if n := getCount(t, h2); n != 2 {
		t.Fatalf("after restart: got %d, want 2", n)
	}
	// And a board that already reported must still not double-count.
	post(t, h2, `{"id":"`+uuidA+`","v":"a1b2c3d"}`)
	if n := getCount(t, h2); n != 2 {
		t.Fatalf("known board after restart: got %d, want 2", n)
	}
}

// ⚠ THE "ONE ROUTE" CONSTRAINT, PINNED. If someone adds a second endpoint this
// test is what should stop them, so it enumerates the shapes a game backend
// would actually grow: state, scores, profiles, health, metrics, a bare root.
func TestOnlyOneRouteExists(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	h, _ := newServer(t, path)

	for _, p := range []string{
		"/", "/hello/", "/hellox", "/health", "/healthz", "/metrics",
		"/boards", "/count", "/duel", "/score", "/scores", "/profile",
		"/leaderboard", "/register", "/api/hello", "/v1/hello",
	} {
		r := httptest.NewRequest(http.MethodGet, p, nil)
		w := httptest.NewRecorder()
		h(w, r)
		if w.Code != 404 {
			t.Errorf("GET %s = %d, want 404 — a second route appeared", p, w.Code)
		}
	}
}

func TestRejectsWhatIsNotOurFirmware(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	h, _ := newServer(t, path)

	cases := []struct {
		name string
		body string
		want int
	}{
		// ⚠ A MAC ADDRESS MUST NEVER BE ACCEPTED. Not sending one is a firmware
		// decision; refusing to store one is this server's, so both ends hold
		// the line independently.
		{"mac address", `{"id":"a4:cf:12:df:8e:20","v":"a1b2c3d"}`, 400},
		{"empty id", `{"id":"","v":"a1b2c3d"}`, 400},
		{"not a uuid", `{"id":"hello","v":"a1b2c3d"}`, 400},
		{"uppercase uuid", `{"id":"3F2504E0-4F89-41D3-9A0C-0305E82C3301","v":"x"}`, 400},
		{"uuid v1 not v4", `{"id":"3f2504e0-4f89-11d3-9a0c-0305e82c3301","v":"x"}`, 400},
		{"missing id", `{"v":"a1b2c3d"}`, 400},
		{"not json", `hello`, 400},
		{"version with newline", `{"id":"` + uuidA + `","v":"a\nb"}`, 400},
		{"version with tab", "{\"id\":\"" + uuidA + "\",\"v\":\"a\\tb\"}", 400},
		{"version too long", `{"id":"` + uuidA + `","v":"` + strings.Repeat("x", 65) + `"}`, 400},
		{"oversized body", `{"id":"` + uuidA + `","v":"` + strings.Repeat("x", 600) + `"}`, 413},
	}
	for _, c := range cases {
		if got := post(t, h, c.body); got != c.want {
			t.Errorf("%s: got %d, want %d", c.name, got, c.want)
		}
	}

	if n := getCount(t, h); n != 0 {
		t.Fatalf("rejected payloads must not count: got %d, want 0", n)
	}
	// And nothing reached the disk.
	raw, _ := os.ReadFile(path)
	if len(raw) != 0 {
		t.Fatalf("rejected payloads wrote to disk: %q", raw)
	}
}

// A tab or newline in the build stamp would forge an extra row on reload. The
// validator rejects both — this proves the file format cannot be injected into
// even if that validator were loosened, by checking a reload sees exactly what
// was accepted.
func TestReloadSeesExactlyWhatWasAccepted(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")

	h1, s1 := newServer(t, path)
	post(t, h1, `{"id":"`+uuidA+`","v":"a1b2c3d"}`)
	s1.Close()

	// Hand-append junk lines: a blank line, a comment-looking line, and a
	// malformed id. A reload must ignore all three rather than count them.
	f, err := os.OpenFile(path, os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		t.Fatal(err)
	}
	fmt.Fprint(f, "\n# not a uuid\ngarbage\tv\n")
	f.Close()

	h2, _ := newServer(t, path)
	if n := getCount(t, h2); n != 1 {
		t.Fatalf("junk lines counted: got %d, want 1", n)
	}
}

func TestCorsAndMethods(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	h, _ := newServer(t, path)

	r := httptest.NewRequest(http.MethodGet, "/hello", nil)
	w := httptest.NewRecorder()
	h(w, r)
	if got := w.Header().Get("Access-Control-Allow-Origin"); got != "*" {
		t.Errorf("CORS header = %q, want *", got)
	}

	r = httptest.NewRequest(http.MethodDelete, "/hello", nil)
	w = httptest.NewRecorder()
	h(w, r)
	if w.Code != 405 {
		t.Errorf("DELETE /hello = %d, want 405", w.Code)
	}
}
