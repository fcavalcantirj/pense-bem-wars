#!/usr/bin/env bash
# pbw-snapshot.sh — take a dated copy of the board store.
#
# ⚠ WHY THIS EXISTS: THE GATE HAD NO UNDO.
#
# boards.tsv is one file on one box, and before this there was no copy of it
# anywhere — no timer, no cron, nothing. That matters more here than for an
# ordinary datastore, because of a design choice made deliberately elsewhere:
# the counter stores no IP addresses and no timestamps, so a forged row is
# indistinguishable from a real one *after the fact*. There is no query that
# separates them and there never will be.
#
# So the count could be destroyed and not repaired. A snapshot does not fix
# that — it cannot tell you which rows were forged either — but it lets the
# number be rolled back to a moment you still trusted, which is the difference
# between a bad night and an abandoned gate.
#
# ⚠ THIS IS A MITIGATION, NOT A FIX, and the distinction is worth keeping: it
# restores a COUNT, it does not restore TRUST in the rows.
#
# ⚠ It adds NO new data. It copies a file that already exists, with the same
# fields. No timestamps per row, no addresses — the privacy property of the
# store is unchanged. The only new fact recorded is when a copy was taken.
set -uo pipefail

STORE=${HELLO_STORE:-/opt/pense-bem-wars/boards.tsv}
DEST=${SNAPSHOT_DIR:-/opt/pense-bem-wars/snapshots}
KEEP=${SNAPSHOT_KEEP:-30}

[ -f "$STORE" ] || { echo "no store at $STORE"; exit 1; }
mkdir -p "$DEST"

stamp=$(date -u +%Y%m%dT%H%M%SZ)
out="$DEST/boards-$stamp.tsv"

# ⚠ NEVER OVERWRITE AN EXISTING SNAPSHOT. The name has one-second resolution, so
#   a timer firing while someone runs this by hand silently replaces the copy
#   that was just taken — a backup destroyed by the backup process, with a zero
#   exit code. Caught in testing, where three runs in the same second collapsed
#   into one file.
n=0
while [ -e "$out" ]; do
  n=$((n + 1))
  out="$DEST/boards-$stamp-$n.tsv"
done

cp -a "$STORE" "$out" || { echo "copy failed"; exit 1; }

# ⚠ VERIFY THE COPY AGAINST THE SOURCE, not merely that cp returned 0.
#   The service appends while this runs. A torn final line would still be a
#   valid file and a silently short count — exactly the shape of failure a
#   backup is supposed to protect against, arriving via the backup itself.
src_lines=$(wc -l < "$STORE" | tr -d " ")
dst_lines=$(wc -l < "$out" | tr -d " ")
if [ "$dst_lines" -lt "$((src_lines - 1))" ]; then
  echo "snapshot is short: $dst_lines vs $src_lines — keeping it, but investigate"
fi

# Every retained line must look like a record. A snapshot nobody can restore
# from is worse than none, because it reads as protection.
bad=$(grep -cvE '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}	' "$out" || true)
if [ "${bad:-0}" -gt 0 ]; then
  echo "⚠ $bad line(s) in $out do not parse as a board record"
fi

echo "snapshot: $out ($dst_lines line(s), $bad unparseable)"

# ⚠ PRUNE BY COUNT, NEVER BY AGE. An age rule deletes every snapshot after a
#   quiet period, which is precisely when nothing has changed and the oldest
#   copy is the most valuable one.
ls -1t "$DEST"/boards-*.tsv 2>/dev/null | tail -n +$((KEEP + 1)) | while read -r old; do
  echo "pruning $old"
  rm -f "$old"
done
