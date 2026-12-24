#!/usr/bin/env bash
# Brings the rolling "latest" release up to date with what this run has uploaded so far: older files a
# new one replaces are removed, and nightly.json is written for the desktop platforms that are there.
# Every build job runs it after its upload, and "Finish release" once more at the end. Jobs can finish
# together, so it looks again after writing, and starts over if more files arrived meanwhile.
# Needs GH_TOKEN, REPO, SHA, VERSION, STARTED (when this run began) and ALL_BUILT (true or false).
set -euo pipefail

# The release's files, one "name updatedAt" each as JSON. (jq on Windows ends its lines with \r.)
list() { gh release view latest --repo "$REPO" --json assets; }
# The update signatures of this version whose files have arrived too.
signed() {
  jq -r --arg v "_${VERSION}_" '[.assets[].name] as $all
    | $all[] | select(endswith(".sig") and contains($v)) | select(rtrimstr(".sig") | IN($all[]))' <<<"$1" | tr -d '\r' | sort
}

publish() {
  local assets ready sigs notes file
  assets="$(list)"

  # What this run didn't upload is left over from an older build, latest.json included (only tagged
  # releases have one). With every platform built it all goes; otherwise only what this run replaced,
  # so a platform that didn't build keeps its last installers. nightly.json is never deleted, only
  # replaced below (--clobber): a newer push can cancel this run at any step.
  jq -r --arg started "$STARTED" --arg all "$ALL_BUILT" '
      def kind: sub("_[0-9][^_]*_"; "_");
      [.assets[] | select(.updatedAt >= $started) | .name | kind] as $new
      | .assets[]
      | select(.name != "nightly.json")
      | select(.name == "latest.json" or
          (.updatedAt < $started and ($all == "true" or (.name | kind | IN($new[])))))
      | .name' <<<"$assets" | tr -d '\r' \
    | while IFS= read -r file; do
        [ -z "$file" ] && continue
        echo "Removing stale asset: $file"
        # Another job may have removed it first.
        gh release delete-asset latest "$file" --repo "$REPO" --yes || true
      done

  # nightly.json: what the Nightly channel installs. A platform that isn't built is left out, as the
  # file has one version for all; with none, the old file stays.
  ready="$(signed "$assets")"
  if [ -z "$ready" ]; then
    echo "No update files from this build yet: nightly.json is left as it was."
    return 0
  fi
  sigs=nightly-sigs
  notes=nightly-notes.md
  rm -rf "$sigs"
  mkdir "$sigs"
  while IFS= read -r file; do
    gh release download latest --repo "$REPO" --pattern "$file" --dir "$sigs"
  done <<<"$ready"
  echo "Nightly build $VERSION, from commit ${SHA::7}." > "$notes"
  node .github/update-manifest.cjs "$sigs" latest "$VERSION" "$notes" nightly.json
  gh release upload latest nightly.json --repo "$REPO" --clobber
  # More arrived while writing: another job's nightly.json may have been overwritten by this one.
  [ "$(signed "$(list)")" = "$ready" ]
}

# (Also tried again when two jobs uploading at once make gh fail.)
for attempt in 1 2 3 4 5 6; do
  # In a subshell of its own, so "set -e" still stops it at the first command that fails.
  set +e
  (set -e; publish)
  result=$?
  set -e
  [ "$result" = 0 ] && exit 0
  echo "Looking again (attempt $attempt)."
  sleep $((attempt * 5))
done
echo "::warning::nightly.json may be behind: \"Finish release\" writes it again."
exit 1
