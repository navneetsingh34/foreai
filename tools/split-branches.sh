#!/bin/sh
# Rebuilds the four deploy branches from main: each branch's root is one app's folder.
#   sh tools/split-branches.sh          rebuild local branches
#   sh tools/split-branches.sh push     ...and push them (force: they are generated, never edited by hand)
set -e
cd "$(git rev-parse --show-toplevel)"
for app in backend frontend admin pioneer-sync; do
  git subtree split --prefix="$app" -b "$app" --rejoin >/dev/null 2>&1 || git subtree split --prefix="$app" -b "$app" >/dev/null
  echo "branch $app -> $(git rev-parse --short "$app")"
done
if [ "$1" = "push" ]; then
  for app in backend frontend admin pioneer-sync; do git push --force origin "$app:$app"; done
fi
