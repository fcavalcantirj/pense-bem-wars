package main

import (
	"os"
	"path/filepath"
	"testing"
)

// ⚠ EXPECTED BUCKETS ARE LITERALS, never derived from classify() itself. An
// assertion whose two sides share a term co-varies into a tautology, and this
// file would then prove only that a function equals itself.
//
// The stamps below are REAL outputs of `git describe --always --dirty --tags`
// as build.sh invokes it, plus the `nogit` fallback it uses when git is absent.
// Inventing plausible-looking stamps would test a format nothing produces.
var stampCases = []struct {
	stamp string
	want  string
	why   string
}{
	{"v1.0.0", buildRelease, "a clean tagged release"},
	{"v2.11.3", buildRelease, "multi-digit components are still a release"},

	{"v1.0.0-3-gabc1234", buildSource, "three commits past the tag — built from source"},
	{"891fd5d", buildSource, "untagged clone: git describe --always gives a bare sha"},
	{"d0f52ba", buildSource, "same, another sha"},
	// ⚠ THE TARBALL CASE. build.sh falls back to `nogit` when git is missing,
	// which is exactly what someone building from a downloaded archive gets.
	// Filing that as `unrecognised` would accuse honest builders of something.
	{"nogit", buildSource, "tarball build — honest, just gitless"},

	{"v1.0.0-dirty", buildModified, "tagged but edited"},
	{"891fd5d-dirty", buildModified, "sha with local edits"},
	{"v1.0.0-3-gabc1234-dirty", buildModified, "past the tag AND edited"},

	{"probe", buildUnrecognised, "not a shape we emit"},
	{"x", buildUnrecognised, "single character"},
	{"1.0.0", buildUnrecognised, "no leading v — not what git describe gives for our tags"},
	{"v", buildUnrecognised, "a bare v is not a version"},
	{"vX.Y.Z", buildUnrecognised, "letters where digits belong"},
	{"ABCDEF1", buildUnrecognised, "uppercase — git shas are lowercase hex"},
	{"891fd5g", buildUnrecognised, "g is not hex"},
}

func TestClassifyStamps(t *testing.T) {
	for _, c := range stampCases {
		if got := classify(c.stamp); got != c.want {
			t.Errorf("classify(%q) = %q, want %q — %s", c.stamp, got, c.want, c.why)
		}
	}
}

// ⚠ EVERY STAMP LANDS IN EXACTLY ONE BUCKET. A classifier written as a chain of
// independent regexes can match twice and silently double-count, which is
// invisible to a per-case test that only asks "did it return the right one".
func TestEveryStampGetsExactlyOneBucket(t *testing.T) {
	buckets := []string{buildRelease, buildSource, buildModified, buildUnrecognised}
	for _, c := range stampCases {
		got := classify(c.stamp)
		hits := 0
		for _, b := range buckets {
			if got == b {
				hits++
			}
		}
		if hits != 1 {
			t.Errorf("classify(%q) = %q, which is in %d known buckets, want exactly 1",
				c.stamp, got, hits)
		}
	}
}

// ⚠⚠ THE INVARIANT THE SITE DEPENDS ON. The page renders "N boards — M on a
// release, K built from source". If the buckets do not sum to boards, the
// published numbers do not add up, and a reader's first conclusion is that the
// count is made up. A hole in the classifier is invisible to every per-stamp
// test above, because each of those only looks at one value at a time.
func TestBucketsAlwaysSumToBoards(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	s, err := openStore(path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.Close() })

	// One board per stamp case, each with a distinct valid UUID.
	for i, c := range stampCases {
		id := uuidForIndex(i)
		if _, err := s.add(id, c.stamp, false); err != nil {
			t.Fatalf("add %s: %v", id, err)
		}
	}

	b := s.builds()
	total := b[buildRelease] + b[buildSource] + b[buildModified] + b[buildUnrecognised]
	if total != s.count() {
		t.Fatalf("buckets sum to %d but boards = %d — the classifier drops boards\n%+v",
			total, s.count(), b)
	}
	// And the split is the one the literals above describe, not merely some
	// split that happens to add up.
	want := map[string]int{buildRelease: 2, buildSource: 4, buildModified: 3, buildUnrecognised: 7}
	for k, v := range want {
		if b[k] != v {
			t.Errorf("%s = %d, want %d", k, b[k], v)
		}
	}
}

// A board that reports two different stamps over its life is counted once, under
// the stamp on its LAST accepted row — consistent with the signed flag, which is
// also last-wins on reload.
func TestABoardCountsOnceUnderItsLatestStamp(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	h, s := newServerMode(t, path, modeMark)

	post(t, h, `{"id":"`+uuidA+`","v":"891fd5d"}`)
	if b := s.builds(); b[buildSource] != 1 {
		t.Fatalf("source = %d, want 1", b[buildSource])
	}

	// The same board, now signed, reporting a release build. That writes the
	// upgrade line — one board, newer stamp.
	postSigned(t, h, `{"id":"`+uuidA+`","v":"v1.0.0"}`)

	b := s.builds()
	if s.count() != 1 {
		t.Fatalf("boards = %d, want 1 — an upgrade is not a new board", s.count())
	}
	if b[buildRelease] != 1 || b[buildSource] != 0 {
		t.Errorf("got release=%d source=%d, want 1 and 0 — the stamp did not follow the board",
			b[buildRelease], b[buildSource])
	}
}

func TestBuildsSurvivesRestart(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")

	h1, s1 := newServerMode(t, path, modeMark)
	post(t, h1, `{"id":"`+uuidA+`","v":"v1.0.0"}`)
	post(t, h1, `{"id":"`+uuidB+`","v":"891fd5d-dirty"}`)
	s1.Close()

	_, s2 := newServerMode(t, path, modeMark)
	b := s2.builds()
	if b[buildRelease] != 1 || b[buildModified] != 1 {
		t.Errorf("after restart got release=%d modified=%d, want 1 and 1 — stamps did not reload",
			b[buildRelease], b[buildModified])
	}
}

// The wire contract the site reads.
func TestGetPublishesTheBreakdown(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	h, _ := newServerMode(t, path, modeMark)

	post(t, h, `{"id":"`+uuidA+`","v":"v1.0.0"}`)
	post(t, h, `{"id":"`+uuidB+`","v":"nogit"}`)

	got := getBuilds(t, h)
	for k, want := range map[string]int{
		buildRelease: 1, buildSource: 1, buildModified: 0, buildUnrecognised: 0,
	} {
		if got[k] != want {
			t.Errorf("builds[%s] = %d, want %d", k, got[k], want)
		}
	}
	// ⚠ All four keys must be present even at zero. An omitted key makes the
	// site render "undefined" rather than "0", and the failure looks like a
	// broken page rather than an empty bucket.
	if len(got) != 4 {
		t.Errorf("builds has %d keys, want all 4 always present: %+v", len(got), got)
	}
}

// uuidForIndex makes a distinct canonical v4 UUID per fixture row.
func uuidForIndex(i int) string {
	const hex = "0123456789abcdef"
	lo := string(hex[i/16%16]) + string(hex[i%16])
	return "3f2504e0-4f89-41d3-9a0c-0305e82c33" + lo
}

// ⚠ THE NUMBERS THE PUBLIC PAGE PRINTS MUST RECONCILE. The site renders
// "N boards — M on a release, K built their own". If those three do not add up,
// the first thing a reader concludes is that the count is invented.
func TestOfficialPlusCommunityAlwaysEqualsBoards(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	s, err := openStore(path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.Close() })

	for i, c := range stampCases {
		if _, err := s.add(uuidForIndex(i), c.stamp, false); err != nil {
			t.Fatal(err)
		}
		official, community := s.officialAndCommunity()
		if official+community != s.count() {
			t.Fatalf("after %d boards: official(%d)+community(%d) != boards(%d)",
				i+1, official, community, s.count())
		}
	}
	official, community := s.officialAndCommunity()
	if official != 2 {
		t.Errorf("official = %d, want 2 (the two clean tagged releases)", official)
	}
	if community != len(stampCases)-2 {
		t.Errorf("community = %d, want %d", community, len(stampCases)-2)
	}
}

// ⚠⚠ THE BUILD STAMP MUST BE ABLE TO CHANGE, AND IT COULD NOT.
//
// add() returned early whenever a board was already known AND already signed:
//
//	if known && (prevSigned || !signed) { return false, nil }
//
// Felipe's board is exactly that. So once it had signed, its stamp was frozen at
// the commit it happened to be running, and NOTHING could move it — flashing a
// tagged release changed the board and could never change the number. `official`
// was unreachable by construction, which reads from outside as "nobody uses the
// release" when the truth is "the server refuses to notice".
//
// A board that updates its firmware is the single most ordinary event this
// counter will ever see, and it was the one case it could not record.
func TestAKnownBoardCanReportANewBuild(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	h, s := newServerMode(t, path, modeMark)

	// Arrive signed, on an untagged commit — the live board's exact state.
	postSigned(t, h, `{"id":"`+uuidA+`","v":"891fd5d"}`)
	if b := s.builds(); b[buildSource] != 1 || b[buildRelease] != 0 {
		t.Fatalf("setup: source=%d release=%d, want 1 and 0", b[buildSource], b[buildRelease])
	}

	// Same board, reflashed from a tag, still signed.
	postSigned(t, h, `{"id":"`+uuidA+`","v":"v1.0.1"}`)

	if s.count() != 1 {
		t.Fatalf("boards = %d, want 1 — a firmware update is not a new board", s.count())
	}
	b := s.builds()
	if b[buildRelease] != 1 || b[buildSource] != 0 {
		t.Fatalf("release=%d source=%d, want 1 and 0 — the stamp did not follow the update",
			b[buildRelease], b[buildSource])
	}
	if official, _ := s.officialAndCommunity(); official != 1 {
		t.Errorf("official = %d, want 1", official)
	}
}

// ...but a board rebooting on the SAME build must still write nothing, or every
// power cycle appends a line and the append-only file grows without bound.
func TestARebootOnTheSameBuildWritesNothing(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	h, _ := newServerMode(t, path, modeMark)

	postSigned(t, h, `{"id":"`+uuidA+`","v":"v1.0.1"}`)
	before, _ := os.ReadFile(path)
	for i := 0; i < 5; i++ {
		postSigned(t, h, `{"id":"`+uuidA+`","v":"v1.0.1"}`)
	}
	after, _ := os.ReadFile(path)
	if string(before) != string(after) {
		t.Fatalf("five identical reboots grew the store:\n before %q\n after  %q", before, after)
	}
}

// ⚠ The latch must survive a stamp change. A board that signed yesterday and
// reports a new build unsigned today must stay signed — otherwise a firmware
// update silently un-signs it, and `signed` drops for a reason nobody could
// trace back to a reflash.
func TestANewBuildDoesNotUnsignABoard(t *testing.T) {
	path := filepath.Join(t.TempDir(), "boards.tsv")
	h, s := newServerMode(t, path, modeMark)

	postSigned(t, h, `{"id":"`+uuidA+`","v":"891fd5d"}`)
	post(t, h, `{"id":"`+uuidA+`","v":"v1.0.1"}`) // new build, unsigned this time

	if s.signedCount() != 1 {
		t.Fatalf("signed = %d after an unsigned reflash, want 1 — the latch broke", s.signedCount())
	}
	if b := s.builds(); b[buildRelease] != 1 {
		t.Errorf("release = %d, want 1 — the stamp should still have followed", b[buildRelease])
	}
}
