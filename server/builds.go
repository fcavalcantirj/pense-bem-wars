package main

// builds.go — how were the counted boards actually built?
//
// Every board already reports a build stamp, and the store has always written it
// as the second column. Nothing read it until now. This turns that existing
// column into the one signal that says something about STRANGERS.
//
// ⚠ WHY THIS MATTERS MORE THAN `signed` DOES. The HMAC key is deliberately not
// published, so `signed` counts only boards the author flashed — a stranger's
// self-built board reports unsigned, exactly like a forged row would. The stamp
// is the axis where those two differ: a real build says `v1.0.0` or a commit sha
// because `git describe` produced it, and a forger has to have decided to type
// something.
//
// ⚠⚠ AND THAT IS EVIDENCE ABOUT A POPULATION, NEVER PROOF ABOUT A ROW. The stamp
// is a string the client chooses; anyone can send `v1.0.0`. What it buys is
// shape — a flood looks like one stamp repeated, or a spike in `unrecognised`.
// It rejects nothing and authenticates nobody, and no surface may say otherwise.
//
// ⚠ The SERVER classifies. Clients render. Which shape counts as a release is
// domain logic, and a copy of that rule in the website would drift the first time
// the tag scheme changes — with nothing to notice, because both would still
// return plausible numbers.

import "regexp"

const (
	// buildRelease — flashed a tagged release, unmodified.
	buildRelease = "release"
	// buildSource — built from source legitimately.
	buildSource = "source"
	// buildModified — built with local edits.
	buildModified = "modified"
	// buildUnrecognised — not a shape this project emits.
	//
	// ⚠ THIS IS NOT "FORGED" AND MUST NEVER BE LABELLED SO. The endpoint accepts
	// any [A-Za-z0-9._-]{1,64}, and a future build system could legitimately
	// produce something new. It is a hint, not a verdict.
	buildUnrecognised = "unrecognised"
)

// The shapes `git describe --always --dirty --tags` actually produces, as
// build.sh invokes it. Anchored, because an unanchored match would file
// "not-v1.0.0-really" as a release.
var (
	reRelease  = regexp.MustCompile(`^v[0-9]+(\.[0-9]+)*$`)
	reDescribe = regexp.MustCompile(`^v[0-9]+(\.[0-9]+)*-[0-9]+-g[0-9a-f]{7,}$`)
	reSha      = regexp.MustCompile(`^[0-9a-f]{7,40}$`)
)

// classify maps one build stamp to exactly one bucket.
//
// ⚠ ORDER IS LOAD-BEARING: `-dirty` is checked FIRST. `v1.0.0-dirty` is a
// release tag that was then edited, and it must not be counted as a clean
// release just because it starts like one.
func classify(stamp string) string {
	if n := len(stamp); n > 6 && stamp[n-6:] == "-dirty" {
		return buildModified
	}
	switch {
	case reRelease.MatchString(stamp):
		return buildRelease
	case reDescribe.MatchString(stamp):
		return buildSource
	case reSha.MatchString(stamp):
		return buildSource
	// ⚠ `nogit` IS AN HONEST BUILD. build.sh emits it when git is absent, which
	// is exactly what someone building from a downloaded tarball gets. Filing it
	// under `unrecognised` would put ordinary users in the suspicious bucket.
	case stamp == "nogit":
		return buildSource
	}
	return buildUnrecognised
}

// builds counts the known boards by how they were built.
//
// ⚠ ALL FOUR KEYS ARE ALWAYS PRESENT, including at zero. An omitted key makes a
// client render "undefined" instead of "0", and that reads as a broken page
// rather than an empty bucket.
//
// ⚠ The returned counts sum to count(), and a test pins that. A classifier with
// a hole would drop boards out of the breakdown while the headline number kept
// climbing — published figures that do not add up, which reads as a made-up count.
func (s *store) builds() map[string]int {
	s.mu.Lock()
	defer s.mu.Unlock()

	out := map[string]int{
		buildRelease:      0,
		buildSource:       0,
		buildModified:     0,
		buildUnrecognised: 0,
	}
	for _, stamp := range s.stamps {
		out[classify(stamp)]++
	}
	return out
}

// officialAndCommunity is the two-number rollup the website renders.
//
// ⚠ COMPUTED HERE, NOT IN THE PAGE, and that is the smart-API rule taken
// literally: even "add these three buckets together" is a domain decision —
// which side does `unrecognised` belong to? — and a copy of that answer in the
// frontend would drift the first time a bucket is added, with both ends still
// rendering plausible numbers.
//
// ⚠ `community` deliberately includes `unrecognised`. Putting it beside
// `official` would imply an unknown stamp is somehow endorsed; putting it in its
// own third number on a landing page invites the reading "these ones are fake",
// which the data does not support. Everything that is not a clean tagged release
// is "someone built this themselves", which is what the project asks people to do.
//
// official + community == boards, always. Test-pinned.
func (s *store) officialAndCommunity() (official, community int) {
	b := s.builds()
	official = b[buildRelease]
	community = b[buildSource] + b[buildModified] + b[buildUnrecognised]
	return official, community
}
