package main

// sign.go — the handshake that separates "a board that knows the key" from
// "anything else that can reach port 80".
//
// ⚠ THIS IS NOT A LOCK, AND CALLING IT ONE WOULD BE THE FIRST LIE.
//
// The firmware repo is public so strangers can build boards, and the gate this
// server exists to measure counts THEIR boards. Any key a stranger's build
// needs is a key an attacker can read. There is no design that escapes that,
// and there is no hardware escape on this board either: the only device-unique
// value on a classic ESP32 is the factory eFuse base MAC, which is broadcast in
// every WiFi frame and therefore identifies without authenticating.
//
// So the signature does one honest job — it makes `signed` a number that a
// drive-by cannot move, sitting beside `boards`, which anyone can. Both are
// published. The reader decides which one to trust, having been told.
//
// ⚠ DEFAULT MODE IS `mark`, NOT `require`, AND THAT IS DELIBERATE. Rejecting
// unsigned POSTs rejects every stranger's self-built board, so the gate would
// read 1 forever and the project would be abandoned for a false reason. A
// wrong-negative gate is the expensive failure here, not a wrong-positive one.

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
)

// signHeader is the request header carrying the hex digest.
//
// ⚠ HYPHENS, NEVER UNDERSCORES. nginx drops headers containing underscores by
// default (underscores_in_headers is off), so `X_PB_Sign` would vanish between
// the board and this process and every real board would silently read unsigned.
const signHeader = "X-PB-Sign"

// signHexLen is the length of a hex-encoded SHA-256 digest.
const signHexLen = sha256.Size * 2

type signMode int

const (
	// modeMark accepts unsigned requests and records them as unsigned.
	modeMark signMode = iota + 1
	// modeRequire answers 401 to an unsigned or badly signed request.
	modeRequire
	// modeOff ignores signatures entirely — the escape hatch for the day
	// signing breaks in the field and boards must keep being counted.
	modeOff
)

func (m signMode) String() string {
	switch m {
	case modeMark:
		return "mark"
	case modeRequire:
		return "require"
	case modeOff:
		return "off"
	}
	return fmt.Sprintf("signMode(%d)", int(m))
}

// parseMode reads the configured mode.
//
// ⚠ NO CASE FOLDING AND NO SYNONYMS. "MARK", "true" and "1" are all rejected
// rather than guessed at, because a config value this server is willing to
// interpret loosely is one it can interpret differently from what was meant —
// and the failure would be a number quietly changing meaning, not an error.
func parseMode(s string) (signMode, error) {
	switch s {
	case "", "mark":
		return modeMark, nil
	case "require":
		return modeRequire, nil
	case "off":
		return modeOff, nil
	}
	return 0, fmt.Errorf("unknown HELLO_HMAC_MODE %q: want mark, require or off", s)
}

// sign returns the lowercase hex HMAC-SHA256 of msg under key.
//
// ⚠ THE MESSAGE IS THE RAW REQUEST BODY, NOT A RE-SERIALISED STRUCTURE.
// Signing a canonicalised form means both ends must agree on that
// canonicalisation forever, and the day they drift every board in the world
// reads unsigned. Signing the bytes that were actually sent cannot drift.
func sign(key, msg []byte) string {
	m := hmac.New(sha256.New, key)
	m.Write(msg)
	return hex.EncodeToString(m.Sum(nil))
}

type verifier struct {
	key  []byte
	mode signMode
}

// newVerifier builds the verifier, refusing a configuration that would be
// silently wrong.
//
// ⚠ AN EMPTY KEY IN mark OR require IS FATAL, ON PURPOSE. The service would
// otherwise start, answer 200 to everything, and mark every board unsigned — so
// `signed` would read 0 and the honest interpretation of that is "every board
// out there is forged". A typo in an env file must stop the service, not invert
// the meaning of the number the whole gate rests on.
func newVerifier(key string, mode signMode) (*verifier, error) {
	if key == "" && mode != modeOff {
		return nil, errors.New("HELLO_HMAC_KEY is empty: set it, or set HELLO_HMAC_MODE=off deliberately")
	}
	return &verifier{key: []byte(key), mode: mode}, nil
}

// valid reports whether header carries a correct signature for body.
//
// It answers only that question. Whether an invalid signature is fatal is the
// mode's business, decided by the caller — keeping the two apart is what lets a
// valid signature be honoured identically in every mode.
func (v *verifier) valid(body []byte, header string) bool {
	if v.mode == modeOff || len(v.key) == 0 {
		return false
	}
	if len(header) != signHexLen {
		return false
	}
	// ⚠ COMPARED AS TEXT, IN CONSTANT TIME, AND BOTH HALVES OF THAT MATTER.
	// Decoding to bytes first would silently accept UPPERCASE hex, so the two
	// ends could disagree about the wire format the day either one normalises;
	// comparing with == would leak how much of a guess was right, one byte at a
	// time. hmac.Equal is subtle.ConstantTimeCompare.
	return hmac.Equal([]byte(header), []byte(sign(v.key, body)))
}
