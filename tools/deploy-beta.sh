#!/bin/sh
# Builds the current branch and publishes it on https://beta-design.volt.link
# (the repository voltbonn/volt-design-beta, served by GitHub Pages).
# usage: sh tools/deploy-beta.sh [path of a clone of volt-design-beta]
set -e
BETA=${1:-../volt-design-beta}
npm run build
SRC=$(git rev-parse --short HEAD)
BRANCH=$(git rev-parse --abbrev-ref HEAD)
find "$BETA" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -R dist/. "$BETA"/
echo beta-design.volt.link > "$BETA/CNAME"
printf '# volt-design-beta\n\nBeta of https://design.volt.link, built from `%s` (%s) of voltbonn/volt-design-editor by tools/deploy-beta.sh. Do not edit by hand: every deploy replaces all files.\n' "$BRANCH" "$SRC" > "$BETA/README.md"
cd "$BETA"
git add -A
git commit -q -m "Beta from $BRANCH $SRC" && git push -q origin main
echo "published $BRANCH $SRC"
