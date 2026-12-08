#!/usr/bin/env bash
# Prints a release's change list: the commits since the last stable release (a v1.2.3 tag, not a -web
# one) before $1 (a commit or tag), one line each, newest first, and the downloads that go with the
# apps. Used by build.yml for the release notes.
set -euo pipefail
end="${1:-HEAD}"
last="$(git tag --list 'v[0-9]*' --sort=-v:refname --merged "$end" | grep -v -- '-web$' | grep -vx "$(git describe --tags --match 'v[0-9]*' --exact-match "$end" 2>/dev/null || echo __none__)" | head -n 1 || true)"
range="${last:+$last..}$end"
echo "### Changes${last:+ since $last}"
echo
git log --no-merges --format='- %s (%h)' "$range" | grep -v -E '^- (Merge|Bump) ' | head -n 60
total="$(git rev-list --no-merges --count "$range")"
[ "$total" -gt 60 ] && echo "- …and $((total - 60)) more"
exit 0
