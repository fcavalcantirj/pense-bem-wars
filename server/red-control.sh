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

SRC=main.go
BAK=$(mktemp)
cp "$SRC" "$BAK"
restore() { cp "$BAK" "$SRC"; }
trap 'restore; rm -f "$BAK"' EXIT

TESTS=(
  TestAddReportsWhetherTheBoardWasNew
  TestCountsDistinctBoards
  TestStoresTheIdentityNotJustTheCount
  TestCountSurvivesRestart
  TestOnlyOneRouteExists
  TestRejectsWhatIsNotOurFirmware
  TestReloadSeesExactlyWhatWasAccepted
  TestCorsAndMethods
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
# mutate <label> <sed-expression> <must-be-caught-by...>
mutate() {
  local label="$1" expr="$2"; shift 2
  local expected=("$@")

  restore
  sed -i '' "$expr" "$SRC"

  # RULE 2: the patch must have actually changed something.
  if cmp -s "$SRC" "$BAK"; then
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
  local caught=() missed=()
  for t in "${TESTS[@]}"; do
    if go test -run "^${t}\$" ./... >/dev/null 2>&1; then
      missed+=("$t")
    else
      caught+=("$t")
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
#    disagree. Those tests prove Go maps are maps. Only the two checks that look
#    at something OTHER than the count can see this: add()'s boolean, and the
#    bytes on disk. That is the whole reason both exist, and naming them here is
#    what stops someone "simplifying" them away later.
mutate "dedup removed — a reboot counts as a new board" \
  's|if _, dup := s.seen\[id\]; dup {|if _, dup := s.seen[id]; false \&\& dup {|' \
  TestAddReportsWhetherTheBoardWasNew TestStoresTheIdentityNotJustTheCount

# 2. Loosen the UUID validator to accept anything — including a MAC address.
mutate "uuid validator loosened to accept anything" \
  's|^var uuidRe = regexp.MustCompile(.*)$|var uuidRe = regexp.MustCompile(`^.*$`)|' \
  TestRejectsWhatIsNotOurFirmware

# 3. Drop the single-route guard: every path becomes the endpoint.
mutate "one-route guard removed" \
  's|if r.URL.Path != "/hello" {|if false {|' \
  TestOnlyOneRouteExists

# 4. Never load the existing file at startup: the count silently resets to zero
#    on every restart, and every known board re-counts.
mutate "startup no longer loads the store from disk" \
  's|if uuidRe.MatchString(id) {|if false \&\& uuidRe.MatchString(id) {|' \
  TestCountSurvivesRestart

# 5. Accept an over-long build stamp — unbounded data written to disk.
mutate "version length cap removed" \
  's|if len(h.V) > maxVersionLen |if false \&\& len(h.V) > maxVersionLen |' \
  TestRejectsWhatIsNotOurFirmware

# 6. Stop writing to disk entirely: in-memory count looks perfect until restart.
#    ⚠ This is the one a count-only assertion would MISS — it is caught by the
#    identity test, which reads the file, and that is why that test exists.
mutate "writes to disk removed (in-memory only)" \
  's|if _, err := s.f.WriteString(id + "\\t" + version + "\\n"); err != nil {|if _, err := io.Discard.Write(nil); err != nil {|' \
  TestStoresTheIdentityNotJustTheCount TestCountSurvivesRestart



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
BLIND

echo
if [ $fail -eq 0 ]; then
  echo "✅ ALL MUTATIONS CAUGHT BY A NAMED TEST."
  exit 0
fi
echo "❌ RED-CONTROL FAILED — see above."
exit 1
