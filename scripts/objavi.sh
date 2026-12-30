#!/bin/zsh
# Proveri, izgradi i pošalji gotovu stranicu na granu gh-pages.
set -e
cd "$(dirname "$0")/.."
npm test
npm run build
D=$(mktemp -d)
trap 'rm -rf "$D"' EXIT
cp -R dist/. "$D"
git -C "$D" init -q -b gh-pages
git -C "$D" config user.name "$(git config user.name)"
git -C "$D" config user.email "$(git config user.email)"
git -C "$D" add -A
git -C "$D" commit -qm "Objava $(date +%d.%m.%Y.)"
git -C "$D" push -qf "$(git remote get-url origin)" gh-pages
echo "Poslato. Stranica se osveži za minut-dva."
