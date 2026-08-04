package main

import (
	"bytes"
	"encoding/hex"
	"strings"
	"testing"
)

// ⚠ THE EXPECTED DIGESTS BELOW ARE PUBLISHED CONSTANTS FROM RFC 4231, PASTED,
// NOT COMPUTED HERE.
//
// This matters more than it looks. The obvious way to test a signature is to
// sign something, sign it again, and assert the two agree — which is a
// tautology: both sides run the same code, so a completely wrong HMAC passes.
// An external vector is the only assertion that can disagree with the
// implementation, and the firmware hand-rolls HMAC-SHA256 in C against these
// same numbers, so agreement between the two ends is evidence rather than
// coincidence.
//
// Source: RFC 4231 §4 "Test Vectors", HMAC-SHA-256 column.
var rfc4231 = []struct {
	name string
	key  []byte
	data []byte
	want string
}{
	{
		name: "case 1 — 20-byte key",
		key:  bytes.Repeat([]byte{0x0b}, 20),
		data: []byte("Hi There"),
		want: "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7",
	},
	{
		name: "case 2 — short ASCII key",
		key:  []byte("Jefe"),
		data: []byte("what do ya want for nothing?"),
		want: "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843",
	},
	{
		name: "case 3 — 20-byte key, 50-byte data",
		key:  bytes.Repeat([]byte{0xaa}, 20),
		data: bytes.Repeat([]byte{0xdd}, 50),
		want: "773ea91e36800e46854db8ebd09181a72959098b3ef8c122d9635514ced565fe",
	},
	{
		// ⚠ THE BRANCH HAND-ROLLED HMACs GET WRONG. A key longer than the
		// 64-byte block must be HASHED first, not truncated and not padded. The
		// firmware's C implementation has that branch and nothing else in
		// either suite would exercise it.
		name: "case 6 — key longer than the block size",
		key:  bytes.Repeat([]byte{0xaa}, 131),
		data: []byte("Test Using Larger Than Block-Size Key - Hash Key First"),
		want: "60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54",
	},
}

func TestSignMatchesRFC4231Vectors(t *testing.T) {
	for _, c := range rfc4231 {
		if got := sign(c.key, c.data); got != c.want {
			t.Errorf("%s:\n got  %s\n want %s", c.name, got, c.want)
		}
	}
}

// The wire format is lowercase hex of 32 bytes. A server that accepted
// uppercase would disagree with a firmware that emits lowercase only when
// someone eventually normalises one side.
func TestSignEmitsSixtyFourLowercaseHexChars(t *testing.T) {
	got := sign([]byte("k"), []byte("m"))
	if len(got) != 64 {
		t.Fatalf("signature length %d, want 64", len(got))
	}
	if got != strings.ToLower(got) {
		t.Errorf("signature is not lowercase: %q", got)
	}
	if _, err := hex.DecodeString(got); err != nil {
		t.Errorf("signature is not hex: %v", err)
	}
}

const testKey = "0e2c4a6e8a0c2e4a6c8e0a2c4e6a8c0e"

func mustVerifier(t *testing.T, key string, mode signMode) *verifier {
	t.Helper()
	v, err := newVerifier(key, mode)
	if err != nil {
		t.Fatalf("newVerifier(%q, %v): %v", key, mode, err)
	}
	return v
}

func TestVerifierAcceptsItsOwnKey(t *testing.T) {
	v := mustVerifier(t, testKey, modeMark)
	body := []byte(`{"id":"` + uuidA + `","v":"a1b2c3d"}`)

	if !v.valid(body, sign([]byte(testKey), body)) {
		t.Fatal("a signature made with the configured key was rejected")
	}
}

// ⚠ EACH CASE CHANGES EXACTLY ONE THING. A rejection test that mangles the body
// AND the signature at once cannot tell you which half the guard actually
// looked at.
func TestVerifierRejects(t *testing.T) {
	v := mustVerifier(t, testKey, modeMark)
	body := []byte(`{"id":"` + uuidA + `","v":"a1b2c3d"}`)
	good := sign([]byte(testKey), body)

	tampered := append([]byte(nil), body...)
	tampered[9] ^= 0x01 // one bit, inside the uuid

	cases := []struct {
		name string
		body []byte
		hdr  string
	}{
		{"no signature at all", body, ""},
		{"signature of a different body", tampered, good},
		{"signature made with another key", body, sign([]byte("not-the-key"), body)},
		{"uppercase hex", body, strings.ToUpper(good)},
		{"truncated", body, good[:62]},
		{"one hex digit flipped", body, flipHex(good)},
		{"not hex at all", body, strings.Repeat("z", 64)},
		{"right length, all zeroes", body, strings.Repeat("0", 64)},
		{"whitespace padded", body, " " + good + " "},
	}
	for _, c := range cases {
		if v.valid(c.body, c.hdr) {
			t.Errorf("%s: ACCEPTED, want rejected", c.name)
		}
	}
}

// flipHex changes the last hex digit to a different one, so the result is still
// valid hex of the right length and differs by exactly one nibble.
func flipHex(s string) string {
	last := s[len(s)-1]
	repl := byte('a')
	if last == 'a' {
		repl = 'b'
	}
	return s[:len(s)-1] + string(repl)
}

func TestModeParsing(t *testing.T) {
	cases := map[string]struct {
		want signMode
		ok   bool
	}{
		"mark":    {modeMark, true},
		"require": {modeRequire, true},
		"off":     {modeOff, true},
		"":        {modeMark, true}, // unset means the default, not an error
		"MARK":    {0, false},       // no case folding: config is exact or it is wrong
		"marc":    {0, false},
		"true":    {0, false},
		"1":       {0, false},
	}
	for in, want := range cases {
		got, err := parseMode(in)
		if want.ok && err != nil {
			t.Errorf("parseMode(%q) errored: %v", in, err)
			continue
		}
		if !want.ok {
			if err == nil {
				t.Errorf("parseMode(%q) = %v, want an error", in, got)
			}
			continue
		}
		if got != want.want {
			t.Errorf("parseMode(%q) = %v, want %v", in, got, want.want)
		}
	}
}

// ⚠ THE FAILURE THIS PREVENTS IS SILENT AND LOOKS HEALTHY. With an empty key
// the service would start, answer 200, accept every board and mark every one of
// them unsigned — so `signed` would read 0 and the honest reading of that is
// "everybody is forging". A typo in an env file must stop the service, not
// quietly invert the meaning of the number the gate rests on.
func TestRefusesToStartWithoutAKeyWhenSignaturesMatter(t *testing.T) {
	for _, m := range []signMode{modeMark, modeRequire} {
		if _, err := newVerifier("", m); err == nil {
			t.Errorf("mode %v started with an empty key — it must refuse", m)
		}
	}
}

func TestOffModeNeedsNoKey(t *testing.T) {
	v, err := newVerifier("", modeOff)
	if err != nil {
		t.Fatalf("mode off must start without a key: %v", err)
	}
	// And it must not claim anything is signed just because checking is off.
	if v.valid([]byte("anything"), "") {
		t.Error("mode off reported an unsigned request as validly signed")
	}
}

// A valid signature is honoured in EVERY mode. Otherwise flipping the mode
// could retroactively un-sign a board that was already counted as signed, and
// the one number that is supposed to be stable would move for a config reason.
func TestAValidSignatureIsHonouredInEveryMode(t *testing.T) {
	body := []byte(`{"id":"` + uuidA + `","v":"x"}`)
	good := sign([]byte(testKey), body)

	for _, m := range []signMode{modeMark, modeRequire} {
		v := mustVerifier(t, testKey, m)
		if !v.valid(body, good) {
			t.Errorf("mode %v rejected a valid signature", m)
		}
	}
}
