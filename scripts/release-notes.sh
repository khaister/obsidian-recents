#!/bin/sh
set -eu

# Print the release notes for a tag: the commit subjects since the previous tag, then a link
# to the full comparison. GitHub's generated notes only list merged pull requests, so they
# come out empty when changes are pushed straight to main.

[ "$#" -eq 1 ] || { printf 'Usage: scripts/release-notes.sh <tag>\n' >&2; exit 1; }
TAG="$1"
git rev-parse --verify "refs/tags/$TAG^{commit}" >/dev/null 2>&1 || { printf 'Error: tag not found: %s\n' "$TAG" >&2; exit 1; }

PREVIOUS_TAG=$(git describe --tags --abbrev=0 "$TAG^" 2>/dev/null || true)
if [ -n "$PREVIOUS_TAG" ]; then RANGE="$PREVIOUS_TAG..$TAG"; else RANGE="$TAG"; fi

NOTES=$(git log --no-merges --pretty='- %h %s' "$RANGE" | grep -v '^- [0-9a-f]* chore(release): ' || true)
if [ -n "$NOTES" ]; then
  printf '%s\n' "$NOTES"
else
  printf -- '- No changes since %s.\n' "${PREVIOUS_TAG:-the start}"
fi
if [ -n "$PREVIOUS_TAG" ]; then
  REPO_URL=$(gh repo view --json url --jq .url)
  printf '\n**Full Changelog**: %s/compare/%s...%s\n' "$REPO_URL" "$PREVIOUS_TAG" "$TAG"
fi
