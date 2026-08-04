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
	return newServerMode(t, path, modeMark)
}

func newServerMode(t *testing.T, path string, mode signMode) (http.HandlerFunc, *store) {
	t.Helper()
	s, err := openStore(path)
	if err != nil {
		t.Fatalf("openStore: %v", err)
	}
	t.Cleanup(func() { s.Close() })
	v, err := newVerifier(testKey, mode)
	if err != nil {
		t.Fatalf("newVerifier: %v", err)
	}
	return handler(s, v), s
}

// post sends an UNSIGNED request — the shape a stranger's board, or a curl,
// produces. Signed requests go through postSigned, so every call site says
// which of the two it is testing rather than leaving it to a default.
func post(t *testing.T, h http.HandlerFunc, body string) int {
	t.Helper()
	return postWith(t, h, body, "")
}

func postSigned(t *testing.T, h http.HandlerFunc, body string) int {
	t.Helper()
	return postWith(t, h, body, sign([]byte(testKey), []byte(body)))
}

func postWith(t *testing.T, h http.HandlerFunc, body, signature string) int {
	t.Helper()
	r := httptest.NewRequest(http.MethodPost, "/hello", strings.NewReader(body))
	if signature != "" {
		r.Header.Set(signHeader, signature)
	}
	w := httptest.NewRecorder()
	h(w, r)
	return w.Code
}

func getCount(t *testing.T, h http.HandlerFunc) int {
	t.Helper()
	return getCounts(t, h)["boards"]
}

func getCounts(t *testing.T, h http.HandlerFunc) map[string]int {
	t.Helper()
	r := httptest.NewRequest(http.MethodGet, "/hello", nil)
	w := httptest.NewRecorder()
	h(w, r)
	if w.Code != 200 {
		t.Fatalf("GET /hello = %d, want 200", w.Code)
	}
	// ⚠ Decoded field by field, not into map[string]int: the response also
	// carries the nested `builds` object, and a blanket int decode would fail on
	// it — which is a test breaking on a shape change, not on a defect.
	var got struct {
		Boards int `json:"boards"`
		Signed int `json:"signed"`
	}
	if err := json.NewDecoder(w.Body).Decode(&got); err != nil {
		t.Fatalf("decode: %v", err)
	}
	return map[string]int{"boards": got.Boards, "signed": got.Signed}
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

	isNew, err := s.add(uuidA, "a1b2c3d", false)
	if err != nil {
		t.Fatalf("add: %v", err)
	}
	if !isNew {
		t.Fatal("first sighting of a board reported as already known")
	}

	isNew, err = s.add(uuidA, "a1b2c3d", false)
	if err != nil {
		t.Fatalf("add: %v", err)
	}
	if isNew {
		t.Fatal("a repeat boot reported as a NEW board — dedup guard is gone")
	}

	isNew, _ = s.add(uuidB, "a1b2c3d", false)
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
	want := uuidA + "\ta1b2c3d\t0\n" + uuidB + "\tdeadbee\t0\n"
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

	// ⚠ A FIXED ALLOWLIST, NEVER AN ECHO OF THE REQUEST'S Origin. This response
	// is cached by nginx for 30 s and shared between visitors, so an echoed
	// value would serve one visitor's origin to the next.
	//
	// ⚠ And the honest limit, stated here so nobody upgrades this in their head
	// later: CORS is enforced by BROWSERS. It stops another website's
	// JavaScript from reading the count. It does not stop curl, a server-side
	// fetch, or an extension — and the number is rendered on a public page
	// anyway. This is hygiene, not access control.
	for _, origin := range []string{
		"https://pense-bem-wars.com",
		"https://www.pense-bem-wars.com",
	} {
		r := httptest.NewRequest(http.MethodGet, "/hello", nil)
		r.Header.Set("Origin", origin)
		w := httptest.NewRecorder()
		h(w, r)
		if got := w.Header().Get("Access-Control-Allow-Origin"); got != origin {
			t.Errorf("Origin %s: CORS header = %q, want %q", origin, got, origin)
		}
	}

	for _, origin := range []string{
		"https://evil.example",
		"http://pense-bem-wars.com",          // scheme matters
		"https://pense-bem-wars.com.evil.io", // suffix attack
		"null",
	} {
		r := httptest.NewRequest(http.MethodGet, "/hello", nil)
		r.Header.Set("Origin", origin)
		w := httptest.NewRecorder()
		h(w, r)
		if got := w.Header().Get("Access-Control-Allow-Origin"); got != "" {
			t.Errorf("Origin %s: got CORS header %q, want none", origin, got)
		}
	}

	// No Origin at all (curl, the board) is a plain request and still answers.
	r := httptest.NewRequest(http.MethodGet, "/hello", nil)
	w := httptest.NewRecorder()
	h(w, r)
	if w.Code != 200 {
		t.Errorf("GET without Origin = %d, want 200", w.Code)
	}

	r = httptest.NewRequest(http.MethodDelete, "/hello", nil)
	w = httptest.NewRecorder()
	h(w, r)
	if w.Code != 405 {
		t.Errorf("DELETE /hello = %d, want 405", w.Code)
	}
}

// ── the signature handshake ────────────────────────────────────────────────
//
// ⚠ WHAT THESE TESTS DO NOT CLAIM. The signature does not make the count
// unforgeable — the key ships inside public firmware, so anyone who wants it
// has it. `signed` raises the cost from one curl to reading the repo and
// implementing HMAC; it does not remove it. Every assertion below is about the
// two numbers staying HONEST, never about them being safe.

func TestUnsignedBoardIsCountedButNotSigned(t *testing.T) {
	h, _ := newServerMode(t, filepath.Join(t.TempDir(), "boards.tsv"), modeMark)

	if c := post(t, h, `{"id":"`+uuidA+`","v":"a1b2c3d"}`); c != 204 {
		t.Fatalf("unsigned POST = %d, want 204 — a stranger's board must not be turned away", c)
	}
	got := getCounts(t, h)
	if got["boards"] != 1 {
		t.Errorf("boards = %d, want 1", got["boards"])
	}
	if got["signed"] != 0 {
		t.Errorf("signed = %d, want 0 — an unsigned board must never count as signed", got["signed"])
	}
}

func TestSignedBoardCountsInBoth(t *testing.T) {
	h, _ := newServerMode(t, filepath.Join(t.TempDir(), "boards.tsv"), modeMark)

	if c := postSigned(t, h, `{"id":"`+uuidA+`","v":"a1b2c3d"}`); c != 204 {
		t.Fatalf("signed POST = %d, want 204", c)
	}
	got := getCounts(t, h)
	if got["boards"] != 1 || got["signed"] != 1 {
		t.Errorf("got boards=%d signed=%d, want 1 and 1", got["boards"], got["signed"])
	}
}

// ⚠ A BAD SIGNATURE IS NOT THE SAME AS NO SIGNATURE, AND IN mark MODE BOTH ARE
// STILL COUNTED. The alternative — rejecting a board because its signature was
// wrong — would turn a firmware bug into an invisible undercount, which is the
// failure this whole design is trying to avoid.
func TestAWrongSignatureIsMarkedUnsignedNotRejected(t *testing.T) {
	h, _ := newServerMode(t, filepath.Join(t.TempDir(), "boards.tsv"), modeMark)
	body := `{"id":"` + uuidA + `","v":"a1b2c3d"}`

	if c := postWith(t, h, body, sign([]byte("wrong-key"), []byte(body))); c != 204 {
		t.Fatalf("badly signed POST = %d, want 204 in mark mode", c)
	}
	got := getCounts(t, h)
	if got["boards"] != 1 || got["signed"] != 0 {
		t.Errorf("got boards=%d signed=%d, want 1 and 0", got["boards"], got["signed"])
	}
}

func TestRequireModeRejectsUnsignedAndStoresNothing(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	h, _ := newServerMode(t, path, modeRequire)

	if c := post(t, h, `{"id":"`+uuidA+`","v":"a1b2c3d"}`); c != 401 {
		t.Fatalf("unsigned POST in require mode = %d, want 401", c)
	}
	if n := getCount(t, h); n != 0 {
		t.Errorf("boards = %d, want 0 — a rejected request must not count", n)
	}
	if raw, _ := os.ReadFile(path); len(raw) != 0 {
		t.Errorf("a rejected request reached disk: %q", raw)
	}

	if c := postSigned(t, h, `{"id":"`+uuidA+`","v":"a1b2c3d"}`); c != 204 {
		t.Fatalf("signed POST in require mode = %d, want 204", c)
	}
	got := getCounts(t, h)
	if got["boards"] != 1 || got["signed"] != 1 {
		t.Errorf("got boards=%d signed=%d, want 1 and 1", got["boards"], got["signed"])
	}
}

// ⚠ VALIDATION COMES BEFORE AUTHENTICATION, AND THE ORDER IS OBSERVABLE.
// A malformed body with no signature must answer 400, not 401: answering 401
// would tell a prober that the body was fine and only the key was missing.
func TestRequireModeStillAnswers400ForRubbish(t *testing.T) {
	h, _ := newServerMode(t, filepath.Join(t.TempDir(), "boards.tsv"), modeRequire)
	if c := post(t, h, `not json at all`); c != 400 {
		t.Errorf("malformed body in require mode = %d, want 400", c)
	}
}

// ⚠⚠ THE UPGRADE LATCH, AND IT IS THE REASON THIS FILE IS APPEND-ONLY RATHER
// THAN REWRITTEN.
//
// Felipe's own board is already in the store, written before signing existed.
// Dedup means a known board never writes again — so without this, his board
// could NEVER become signed, `signed` would sit at 0 forever with the key
// working perfectly, and the only number the gate can trust would be dead on
// arrival. The fix is one extra line, last-wins on reload.
func TestAKnownBoardUpgradesFromUnsignedToSigned(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	h, _ := newServerMode(t, path, modeMark)
	body := `{"id":"` + uuidA + `","v":"a1b2c3d"}`

	post(t, h, body) // arrives unsigned first, as the real board did
	if got := getCounts(t, h); got["signed"] != 0 {
		t.Fatalf("signed = %d before the upgrade, want 0", got["signed"])
	}

	postSigned(t, h, body)
	got := getCounts(t, h)
	if got["boards"] != 1 {
		t.Errorf("boards = %d after upgrade, want 1 — an upgrade is not a new board", got["boards"])
	}
	if got["signed"] != 1 {
		t.Fatalf("signed = %d after a valid signature from a known board, want 1", got["signed"])
	}

	// Exactly one upgrade line, and never more however many times it reboots.
	postSigned(t, h, body)
	postSigned(t, h, body)
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	want := uuidA + "\ta1b2c3d\t0\n" + uuidA + "\ta1b2c3d\t1\n"
	if string(raw) != want {
		t.Errorf("store contents wrong — the latch is not one-way.\n got: %q\nwant: %q", raw, want)
	}
}

// The latch only turns one way: a board that signed once is not un-signed by a
// later unsigned boot (a flaky build, or someone replaying its body).
func TestSignedNeverDowngrades(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	h, _ := newServerMode(t, path, modeMark)
	body := `{"id":"` + uuidA + `","v":"a1b2c3d"}`

	postSigned(t, h, body)
	post(t, h, body)

	if got := getCounts(t, h); got["signed"] != 1 {
		t.Errorf("signed = %d after an unsigned reboot, want 1", got["signed"])
	}
	raw, _ := os.ReadFile(path)
	if want := uuidA + "\ta1b2c3d\t1\n"; string(raw) != want {
		t.Errorf("an unsigned reboot wrote to disk.\n got: %q\nwant: %q", raw, want)
	}
}

func TestSignedFlagSurvivesRestart(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")

	h1, s1 := newServerMode(t, path, modeMark)
	postSigned(t, h1, `{"id":"`+uuidA+`","v":"a1b2c3d"}`)
	post(t, h1, `{"id":"`+uuidB+`","v":"a1b2c3d"}`)
	s1.Close()

	h2, _ := newServerMode(t, path, modeMark)
	got := getCounts(t, h2)
	if got["boards"] != 2 {
		t.Errorf("boards after restart = %d, want 2", got["boards"])
	}
	if got["signed"] != 1 {
		t.Errorf("signed after restart = %d, want 1 — the flag did not survive reload", got["signed"])
	}
}

// ⚠⚠ THIS IS LOAD-BEARING ON REAL DATA RIGHT NOW, NOT A HYPOTHETICAL.
//
// The single row in the live store is still two-column — `uuid<TAB>version`,
// written before signing existed — because dedup means a known board never
// rewrites its row, and Felipe's board has not yet booted the signed firmware.
// So the one row the entire gate rests on is exactly the row this test covers.
//
// If this ever gets "simplified away" as a legacy case, the failure is not a
// missing feature: the live board stops loading, `boards` reads 0, and the
// number looks like a fresh install rather than a bug. Delete it only after
// checking that no two-column row remains on the box.
//
// It must load, count, and read unsigned — not vanish, and not be mistaken for
// signed.
func TestLegacyTwoColumnRowLoadsAsUnsigned(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	if err := os.WriteFile(path, []byte(uuidA+"\tab12cd3\n"), 0o600); err != nil {
		t.Fatal(err)
	}

	h, _ := newServerMode(t, path, modeMark)
	got := getCounts(t, h)
	if got["boards"] != 1 {
		t.Errorf("boards = %d, want 1 — a legacy row must still count", got["boards"])
	}
	if got["signed"] != 0 {
		t.Errorf("signed = %d, want 0 — a legacy row must not be assumed signed", got["signed"])
	}
}

func TestOffModeCountsEverythingAsUnsigned(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	s, err := openStore(path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.Close() })
	v, err := newVerifier("", modeOff)
	if err != nil {
		t.Fatal(err)
	}
	h := handler(s, v)

	postSigned(t, h, `{"id":"`+uuidA+`","v":"a1b2c3d"}`)
	post(t, h, `{"id":"`+uuidB+`","v":"a1b2c3d"}`)

	got := getCounts(t, h)
	if got["boards"] != 2 {
		t.Errorf("boards = %d, want 2 — off mode must still count", got["boards"])
	}
	if got["signed"] != 0 {
		t.Errorf("signed = %d, want 0 — with checking off nothing may be claimed as verified", got["signed"])
	}
}

// ⚠ THE SIGNATURE COVERS THE BODY, SO THE BODY CANNOT BE SWAPPED UNDER IT.
// Lifting a valid header off one request and replaying it with a different
// UUID is exactly how someone would try to mint signed boards from one
// observed board.
func TestASignatureCannotBeMovedToAnotherBody(t *testing.T) {
	h, _ := newServerMode(t, filepath.Join(t.TempDir(), "boards.tsv"), modeMark)
	bodyA := `{"id":"` + uuidA + `","v":"a1b2c3d"}`
	bodyB := `{"id":"` + uuidB + `","v":"a1b2c3d"}`

	postSigned(t, h, bodyA)
	if c := postWith(t, h, bodyB, sign([]byte(testKey), []byte(bodyA))); c != 204 {
		t.Fatalf("replayed-header POST = %d, want 204 in mark mode", c)
	}

	got := getCounts(t, h)
	if got["boards"] != 2 {
		t.Errorf("boards = %d, want 2", got["boards"])
	}
	if got["signed"] != 1 {
		t.Errorf("signed = %d, want 1 — a lifted signature signed a body it does not cover", got["signed"])
	}
}

// ── configuration and failure paths ────────────────────────────────────────

// ⚠ A MISTYPED ENV NAME MUST NOT LOOK LIKE A WORKING CONFIG. env() silently
// substituting a default is exactly how a service ends up storing to the wrong
// file or listening on the wrong address while every log line looks healthy.
func TestEnvFallsBackOnlyWhenUnset(t *testing.T) {
	const name = "HELLO_TEST_ONLY_VAR"
	if got := env(name, "fallback"); got != "fallback" {
		t.Errorf("unset: got %q, want fallback", got)
	}
	t.Setenv(name, "chosen")
	if got := env(name, "fallback"); got != "chosen" {
		t.Errorf("set: got %q, want chosen", got)
	}
	// An empty value is treated as unset — pinned because it is a real choice,
	// not an accident: `HELLO_HMAC_KEY=` in an env file means "I forgot", and
	// the verifier refuses to start on it rather than running keyless.
	t.Setenv(name, "")
	if got := env(name, "fallback"); got != "fallback" {
		t.Errorf("empty: got %q, want fallback", got)
	}
}

// The mode name is printed at startup and is the value an operator types into
// the env file. Literals, so a rename cannot quietly change the contract.
func TestModeNamesAreStable(t *testing.T) {
	for mode, want := range map[signMode]string{
		modeMark:    "mark",
		modeRequire: "require",
		modeOff:     "off",
	} {
		if got := mode.String(); got != want {
			t.Errorf("got %q, want %q", got, want)
		}
		// And the name round-trips through the parser an operator will use.
		back, err := parseMode(want)
		if err != nil || back != mode {
			t.Errorf("parseMode(%q) = %v, %v — does not round-trip", want, back, err)
		}
	}
}

// ⚠ IF THE PREFLIGHT DOES NOT ADVERTISE THE SIGNATURE HEADER, A BROWSER WOULD
// REFUSE TO SEND IT — and the failure is silent: the POST simply never leaves,
// with no server-side trace. Nothing sends signed POSTs from a browser today,
// which is exactly why this would rot unnoticed until something does.
func TestPreflightAdvertisesTheSignatureHeader(t *testing.T) {
	h, _ := newServer(t, filepath.Join(t.TempDir(), "boards.tsv"))

	r := httptest.NewRequest(http.MethodOptions, "/hello", nil)
	r.Header.Set("Origin", "https://pense-bem-wars.com")
	w := httptest.NewRecorder()
	h(w, r)

	if w.Code != 204 {
		t.Fatalf("OPTIONS = %d, want 204", w.Code)
	}
	if got := w.Header().Get("Access-Control-Allow-Methods"); !strings.Contains(got, "POST") {
		t.Errorf("Allow-Methods = %q, want it to include POST", got)
	}
	if got := w.Header().Get("Access-Control-Allow-Headers"); !strings.Contains(got, signHeader) {
		t.Errorf("Allow-Headers = %q, want it to include %s", got, signHeader)
	}
}

// ⚠ A STORE THAT CANNOT BE OPENED MUST BE FATAL, NOT EMPTY. Starting with a
// silently empty set would re-count every board that ever reported, and the
// number would look plausible — a fresh-looking count is indistinguishable from
// a correct one.
func TestOpenStoreFailsLoudlyOnAnUnusablePath(t *testing.T) {
	dir := t.TempDir() // a directory is not a file we can append to
	if _, err := openStore(dir); err == nil {
		t.Fatal("openStore succeeded on a directory — it must refuse")
	}
}

// ⚠ A FAILED WRITE MUST NOT COUNT. If the in-memory set were updated before the
// disk write succeeded, a full disk would produce a count that is right until
// the next restart and wrong forever after — the worst shape of wrong, because
// it looks fine at the moment you check it.
func TestAFailedWriteIsA500AndDoesNotCount(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	h, s := newServer(t, path)

	s.f.Close() // every subsequent append fails

	if c := post(t, h, `{"id":"`+uuidA+`","v":"a1b2c3d"}`); c != 500 {
		t.Fatalf("POST with a broken store = %d, want 500", c)
	}
	if n := getCount(t, h); n != 0 {
		t.Errorf("boards = %d after a failed write, want 0", n)
	}
}

func getBuilds(t *testing.T, h http.HandlerFunc) map[string]int {
	t.Helper()
	r := httptest.NewRequest(http.MethodGet, "/hello", nil)
	w := httptest.NewRecorder()
	h(w, r)
	if w.Code != 200 {
		t.Fatalf("GET /hello = %d, want 200", w.Code)
	}
	var got struct {
		Builds map[string]int `json:"builds"`
	}
	if err := json.NewDecoder(w.Body).Decode(&got); err != nil {
		t.Fatalf("decode: %v", err)
	}
	return got.Builds
}
