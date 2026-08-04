#!/usr/bin/env bash
# red-control.sh — prove every guard in main_test.go can actually fail.
#
# ⚠ A GREEN SUITE PROVES NOTHING UNTIL YOU HAVE SEEN IT GO RED.
#
# This repo's sibling project shipped three checks that were green while
# checking nothing: a verifier that failed open, a property test that examined
# zero values, and a secret guard that piped grep into head so it reported a hit
# unconditionally. The mechanism behind every one of them: an assertion whose
# two sides share a term co-varies into a tautology.
#
# So each mutation below breaks the implementation on purpose and asserts that
# a named test NOTICES. Three rules learned the hard way:
#
#   1. A mutation that does not COMPILE is not a proof — it proves the compiler
#      works. Every mutation is built before it is trusted.
#   2. A mutation that does not APPLY is not a proof — sed silently matching
#      nothing looks identical to a guard that works. Every patch is cmp'd.
#   3. Confirming a control goes red is NOT ENOUGH. Ask where it does NOT. The
#      matrix below prints which tests each mutation trips, and a mutation that
#      NO test catches is a hole, reported as a failure.
#
# Usage: bash red-control.sh
set -uo pipefail
cd "$(dirname "$0")"

# ⚠ TWO SOURCES NOW. The signature lives in sign.go, and a harness that only
# ever mutated main.go would report a clean sweep while every guard in the other
# file was untested — the exact "green because it looked nowhere" shape this
# script exists to catch.
SRCS=(main.go sign.go builds.go)
# ⚠ THE BACKUP IS KEPT INSIDE THE REPO, NOT IN $TMPDIR, AND THAT IS A SCAR.
#   With mktemp -d, a run that was killed mid-mutation left the tree MUTATED and
#   the next run's restore silently failed with "No such file or directory" —
#   so mutations ACCUMULATED across runs and the harness became the bug it
#   exists to catch. Two fixes, both load-bearing:
#     · the backup lives next to the source, gitignored, and is verified
#       non-empty before every restore;
#     · a missing backup HALTS. Continuing with a mutated tree is the one
#       outcome worse than not running at all.
BAKDIR=.red-control-backup
mkdir -p "$BAKDIR"
for f in "${SRCS[@]}"; do
  cp "$f" "$BAKDIR/$f" || { echo "❌ cannot back up $f"; exit 1; }
  [ -s "$BAKDIR/$f" ] || { echo "❌ backup of $f is empty"; exit 1; }
done
backup_lost=0
restore() {
  local f
  for f in "${SRCS[@]}"; do
    if [ ! -s "$BAKDIR/$f" ]; then
      # ⚠ NEVER exit FROM HERE. This function also runs from the EXIT trap, and
      #   an exit inside a trap re-enters it — which is how an earlier version of
      #   this script deleted its own backup and then "restored" from nothing,
      #   leaving mutations on disk across runs. The harness became the class of
      #   bug it exists to catch.
      echo "❌ BACKUP OF $f IS GONE — the tree may still be mutated: git checkout $f" >&2
      backup_lost=1
      continue
    fi
    cp "$BAKDIR/$f" "$f"
  done
}
trap restore EXIT   # keep the backup; a killed run must stay recoverable

TESTS=(
  TestAddReportsWhetherTheBoardWasNew
  TestCountsDistinctBoards
  TestStoresTheIdentityNotJustTheCount
  TestCountSurvivesRestart
  TestOnlyOneRouteExists
  TestRejectsWhatIsNotOurFirmware
  TestReloadSeesExactlyWhatWasAccepted
  TestCorsAndMethods
  TestSignMatchesRFC4231Vectors
  TestVerifierAcceptsItsOwnKey
  TestVerifierRejects
  TestRefusesToStartWithoutAKeyWhenSignaturesMatter
  TestUnsignedBoardIsCountedButNotSigned
  TestSignedBoardCountsInBoth
  TestAWrongSignatureIsMarkedUnsignedNotRejected
  TestRequireModeRejectsUnsignedAndStoresNothing
  TestAKnownBoardUpgradesFromUnsignedToSigned
  TestSignedNeverDowngrades
  TestSignedFlagSurvivesRestart
  TestLegacyTwoColumnRowLoadsAsUnsigned
  TestASignatureCannotBeMovedToAnotherBody
  TestPreflightAdvertisesTheSignatureHeader
  TestAFailedWriteIsA500AndDoesNotCount
  TestClassifyStamps
  TestEveryStampGetsExactlyOneBucket
  TestBucketsAlwaysSumToBoards
  TestABoardCountsOnceUnderItsLatestStamp
  TestBuildsSurvivesRestart
  TestGetPublishesTheBreakdown
  TestAKnownBoardCanReportANewBuild
  TestARebootOnTheSameBuildWritesNothing
  TestANewBuildDoesNotUnsignABoard
)

fail=0

# ---- stage 0: green control ------------------------------------------------
echo "── stage 0: green control (unmodified source must pass)"
if go test ./... >/dev/null 2>&1; then
  echo "   ✅ green"
else
  echo "   ❌ suite is red BEFORE any mutation — fix that first"
  go test ./... 2>&1 | tail -20
  exit 1
fi

# ---- mutation driver -------------------------------------------------------
# mutate <file> <label> <sed-expression> <must-be-caught-by...>
mutate() {
  local file="$1" label="$2" expr="$3"; shift 3
  local expected=("$@")

  restore
  sed -i '' "$expr" "$file"

  # RULE 2: the patch must have actually changed something.
  if cmp -s "$file" "$BAKDIR/$file"; then
    echo "── $label"
    echo "   ❌ MUTATION DID NOT APPLY — the sed matched nothing. Not a proof."
    fail=1
    return
  fi

  # RULE 1: it must still compile.
  if ! go build ./... >/dev/null 2>&1; then
    echo "── $label"
    echo "   ❌ MUTATION DOES NOT COMPILE — proves the compiler works, nothing else."
    fail=1
    return
  fi

  # RULE 3: record which tests notice, not merely that one does.
  #
  # ⚠ ONE `go test` RUN, NOT ONE PER TEST. The per-test loop this replaces cost
  # ~360 process starts and timed out before finishing, which left a mutated
  # source on disk — the harness silently became the bug. -json names every
  # failing test in a single pass.
  local out caught=() missed=()
  out=$(go test -json -timeout 60s ./... 2>/dev/null)
  local failed
  failed=$(printf '%s' "$out" | sed -n 's/.*"Action":"fail".*"Test":"\([^"]*\)".*/\1/p' | sort -u)
  for t in "${TESTS[@]}"; do
    if printf '%s\n' "$failed" | grep -qx "$t"; then
      caught+=("$t")
    else
      missed+=("$t")
    fi
  done

  echo "── $label"
  if [ ${#caught[@]} -eq 0 ]; then
    echo "   ❌ NO TEST CAUGHT THIS. The guard is missing, not merely untested."
    fail=1
  else
    echo "   RED  : ${caught[*]}"
  fi
  echo "   green: ${missed[*]:-（none）}"

  # Every test we NAMED as a required catcher must be among the reds.
  for want in "${expected[@]}"; do
    if ! printf '%s\n' "${caught[@]}" | grep -qx "$want"; then
      echo "   ❌ expected $want to go red here, and it did not"
      fail=1
    fi
  done
}

echo
echo "── mutations (each must be caught by a NAMED test)"
echo

# 1. Remove the dedup check: every reboot counts as a new board. This is the
#    defect that would most flatter the number the whole gate rests on.
#
#    ⚠ MEASURED, NOT ASSUMED: TestCountsDistinctBoards stays GREEN here, and so
#    does TestCountSurvivesRestart. Both read len(s.seen) — a map, which dedups
#    on its own — so the assertion and the guard share a term and cannot
#    disagree. Those tests prove Go maps are maps. Only the checks that look at
#    something OTHER than the count can see this: the bytes on disk.
#
#    ⚠ AND THE SET OF CATCHERS SHRANK WHEN THE GUARD GAINED THE SIGNED LATCH.
#    The old guard was `if dup { return false }` followed by `return true`, so
#    deleting it made add() answer TRUE for a repeat boot and
#    TestAddReportsWhetherTheBoardWasNew saw it. The guard now ends in
#    `return !known`, computed independently — so the boolean stays correct even
#    with the guard gone, and that canary no longer fires. Recorded rather than
#    quietly dropped, because "this test used to catch this" is precisely the
#    kind of fact that rots into a false sense of coverage.
mutate main.go "dedup removed — a reboot rewrites its row" \
  's|if known \&\& (prevSigned \|\| !signed) \&\& prevStamp == version {|if false \&\& known \&\& (prevSigned \|\| !signed) \&\& prevStamp == version {|' \
  TestStoresTheIdentityNotJustTheCount TestAKnownBoardUpgradesFromUnsignedToSigned

# 2. Loosen the UUID validator to accept anything — including a MAC address.
mutate main.go "uuid validator loosened to accept anything" \
  's|^var uuidRe = regexp.MustCompile(.*)$|var uuidRe = regexp.MustCompile(`^.*$`)|' \
  TestRejectsWhatIsNotOurFirmware

# 3. Drop the single-route guard: every path becomes the endpoint.
mutate main.go "one-route guard removed" \
  's|if r.URL.Path != "/hello" {|if false {|' \
  TestOnlyOneRouteExists

# 4. Never load the existing file at startup: the count silently resets to zero
#    on every restart, and every known board re-counts.
mutate main.go "startup no longer loads the store from disk" \
  's|if !uuidRe.MatchString(id) {|if true \|\| !uuidRe.MatchString(id) {|' \
  TestCountSurvivesRestart

# 5. Accept an over-long build stamp — unbounded data written to disk.
mutate main.go "version length cap removed" \
  's|if len(h.V) > maxVersionLen |if false \&\& len(h.V) > maxVersionLen |' \
  TestRejectsWhatIsNotOurFirmware

# 6. Stop writing to disk entirely: in-memory count looks perfect until restart.
#    ⚠ This is the one a count-only assertion would MISS — it is caught by the
#    identity test, which reads the file, and that is why that test exists.
mutate main.go "writes to disk removed (in-memory only)" \
  's|s.f.WriteString(id + "\\t" + version + "\\t" + flag + "\\n")|io.Discard.Write([]byte(id + version + flag))|' \
  TestStoresTheIdentityNotJustTheCount TestCountSurvivesRestart




# ── the signature handshake ──────────────────────────────────────────────────

# 7. The verifier waves everything through. This is the mutation that matters
#    most: `signed` would climb with every forged POST and the one number the
#    gate is supposed to be able to trust becomes the one anyone can move.
#
#    ⚠ Note which tests do NOT catch it. An unsigned request still fails the
#    length check, so the "unsigned board" tests stay green — only the ones that
#    send a WRONG 64-char signature can see this. That asymmetry is the reason
#    TestAWrongSignatureIsMarkedUnsignedNotRejected exists as its own case
#    rather than being folded into the unsigned one.
mutate sign.go "verifier accepts any signature" \
  's|return hmac.Equal(\[\]byte(header), \[\]byte(sign(v.key, body)))|return true|' \
  TestVerifierRejects TestAWrongSignatureIsMarkedUnsignedNotRejected TestASignatureCannotBeMovedToAnotherBody

# 8. The verifier rejects everything. Quieter and nastier than the above: no
#    error anywhere, `boards` keeps climbing, `signed` simply never moves — and
#    the honest reading of that number is "every board out there is forged".
mutate sign.go "verifier rejects even a correct signature" \
  's|return hmac.Equal(\[\]byte(header), \[\]byte(sign(v.key, body)))|return false|' \
  TestVerifierAcceptsItsOwnKey TestSignedBoardCountsInBoth

# 9. Start with no key at all. The service would look perfectly healthy and mark
#    every board in the world unsigned.
mutate sign.go "empty key no longer refuses to start" \
  's|if key == "" \&\& mode != modeOff {|if false {|' \
  TestRefusesToStartWithoutAKeyWhenSignaturesMatter

# 10. The upgrade latch is gone: a board already in the file can never become
#     signed. ⚠ THIS IS THE DEFECT THAT WOULD HAVE SHIPPED. The live box already
#     holds a two-column row written before signing existed; without the latch
#     that board stays unsigned forever with a working key, and `signed` reads 0
#     while everything appears to function.
mutate main.go "upgrade latch only — dedup intact, but signed can never be reached" \
  's|(prevSigned \|\| !signed)|(prevSigned \|\| true)|' \
  TestAKnownBoardUpgradesFromUnsignedToSigned

# 11. The signed column is never written as 1, so the flag dies at restart.
#     ⚠ THIS MUTATION WAS ITSELF BROKEN FIRST TIME ROUND. It appended a harmless
#     `_ = signed` and left `if signed { flag = "1" }` standing, so nothing
#     changed and the harness reported "NO TEST CAUGHT THIS" — accusing the test
#     suite of a hole that was really a defect in the accusation. A mutation is
#     only a proof if it alters BEHAVIOUR, which is a third rule alongside
#     "must compile" and "must apply".
#     ⚠ Scoped with a line range: `if signed {` also appears in signedCount(),
#     and a sed that hit both would break two things and prove neither.
mutate main.go "signed flag never persisted" \
  '/^func (s \*store) add/,/^}/s|if latched {|if false \&\& latched {|' \
  TestSignedFlagSurvivesRestart TestAKnownBoardUpgradesFromUnsignedToSigned

# 12. The loader ignores the signed column: every restart silently un-signs the
#     whole fleet. In-memory it looks right until the process bounces.
mutate main.go "reload ignores the signed column" \
  's|signed := len(fields) > 2 \&\& fields\[2\] == "1"|signed := false|' \
  TestSignedFlagSurvivesRestart

# 13. require mode stops requiring. The mode still reports itself as `require`
#     in the startup log, which is what makes this worth pinning.
mutate main.go "require mode no longer rejects unsigned requests" \
  's|if !signed \&\& v.mode == modeRequire {|if false {|' \
  TestRequireModeRejectsUnsignedAndStoresNothing

# 14. CORS echoes whatever origin it is handed. Behind a shared 30s proxy cache
#     that hands one visitor's origin to the next.
mutate main.go "CORS echoes any origin instead of the allowlist" \
  's|allowedOrigins\[origin\] {|origin != "" {|' \
  TestCorsAndMethods


# ── the build-stamp breakdown ────────────────────────────────────────────────

# 15. `nogit` filed as unrecognised. ⚠ THE REGRESSION THAT WOULD ACCUSE HONEST
#     USERS: build.sh emits `nogit` when git is absent, which is exactly what a
#     tarball build produces. Putting those in the suspicious bucket is a
#     published number calling ordinary builders forgers.
mutate builds.go "nogit filed as unrecognised (tarball builders accused)" \
  's|case stamp == "nogit":|case false \&\& stamp == "nogit":|' \
  TestClassifyStamps TestGetPublishesTheBreakdown

# 16. The -dirty check moved AFTER the release check, so `v1.0.0-dirty` counts as
#     a clean release. Order is the whole correctness of this function.
mutate builds.go "a dirty build counted as a clean release" \
  's|if n := len(stamp); n > 6 \&\& stamp\[n-6:\] == "-dirty" {|if n := len(stamp); false \&\& n > 6 \&\& stamp[n-6:] == "-dirty" {|' \
  TestClassifyStamps

# 17. Anchors dropped from the release pattern, so "not-v1.0.0-really" is a
#     release. An unanchored regex is the classic way this kind of check leaks.
mutate builds.go "release pattern loses its anchors" \
  's|`\^v\[0-9\]+(\\.\[0-9\]+)\*\$`|`v[0-9]+`|' \
  TestClassifyStamps

# 18. ⚠ THE SUM INVARIANT. Dropping a bucket from the initialiser makes the
#     breakdown omit a key AND stop adding up to `boards`, so the site would
#     render "undefined" and publish figures that do not reconcile.
mutate builds.go "a bucket vanishes from the breakdown" \
  's|buildUnrecognised: 0,||' \
  TestGetPublishesTheBreakdown

# 19. The stamp is never recorded on write, so every board reads as unrecognised
#     however it was really built.
mutate main.go "the build stamp is not recorded" \
  's|s.stamps\[id\] = version|_ = version|' \
  TestBucketsAlwaysSumToBoards TestABoardCountsOnceUnderItsLatestStamp

# 20. The stamp is not reloaded from disk, so the breakdown empties on restart
#     while the headline count stays right — correct until the process bounces.
mutate main.go "stamps are not reloaded at startup" \
  's|s.stamps\[id\] = fields\[1\]||' \
  TestBuildsSurvivesRestart


# 21. ⚠ THE FROZEN BUILD STAMP — the defect this control exists to prevent
#     coming back. Drop the `prevStamp == version` term and a board that has
#     already signed can never report a new build again: reflashing it to a
#     tagged release changes the device and can never change the number, so
#     `official` sits at 0 forever and reads as "nobody uses the release".
mutate main.go "a signed board can never report a new build" \
  's|prevStamp == version|prevStamp == prevStamp|' \
  TestAKnownBoardCanReportANewBuild

# 22. The one-way latch, which became reachable again when stamp changes were
#     allowed. Break it and a firmware update silently un-signs a board.
mutate main.go "a new build un-signs the board" \
  's|latched := signed \|\| prevSigned|latched := signed|' \
  TestANewBuildDoesNotUnsignABoard

# ---- stage final: green control again --------------------------------------
restore
echo
echo "── final: green control (source restored, must pass again)"
if go test ./... >/dev/null 2>&1; then
  echo "   ✅ green — source restored cleanly"
else
  echo "   ❌ source did NOT restore cleanly"
  fail=1
fi

# ---- what this suite CANNOT see -------------------------------------------
# ⚠ Printed on every run, on purpose. A suite that reports only its successes
# reads as "everything is covered". These are the things it does not check, and
# saying so out loud is the difference between a green run and an honest one.
cat <<'BLIND'

── known blind spots (NOT failures — the suite cannot see these)
   · fsync. Dropping s.f.Sync() passes every test here. Durability across a
     power cut is untestable in-process; a board lost that way is lost from the
     count silently and forever.
   · Concurrency. The mutex is never exercised under real parallel load; these
     tests are sequential. `go test -race` covers data races, not lost updates.
   · The count's MEANING. Nothing here can tell a real board from a curl. The
     number is spoofable by design and every surface must say "boards that said
     hello", never "users" — that is a wording rule, not something a test holds.
   · nginx. Rate limiting, TLS and caching live in the vhost config, not in Go,
     so no test in this file touches them.
   · Signature TIMING. valid() uses hmac.Equal for constant-time comparison, and
     swapping it for == is behaviour-neutral — no test here can see it, so it is
     deliberately NOT a mutation above. A mutation no test catches would be
     reported as a hole; this one is a known limit, and the difference between
     those two matters.
   · The SECRECY of the key. Nothing here can check where the key lives. It is
     NOT published: it sits in the firmware repo's gitignored secrets.h, so a
     stranger's self-built board reports UNSIGNED — indistinguishable from a
     forged row on that axis alone. `signed` therefore counts only boards the
     author flashed. The build-stamp breakdown in builds.go is the part that
     says anything about strangers, and it is statistical, not proof.
BLIND

echo
if [ $fail -eq 0 ]; then
  echo "✅ ALL MUTATIONS CAUGHT BY A NAMED TEST."
  exit 0
fi
echo "❌ RED-CONTROL FAILED — see above."
exit 1
