#!/usr/bin/env bash
# Builds a ready-to-upload package for cPanel "Setup Node.js App" hosting (for example BigRock).
# Output: dist/ldp-crm-cpanel.zip. Unzip it into the Node.js app's folder; the startup file is server.js.
# No secrets are included: set DATABASE_URL in cPanel's environment variables.
set -euo pipefail
cd "$(dirname "$0")/.."

rm -rf .next dist
BUILD_STANDALONE=1 npx next build

out=.next/standalone
cp -r public "$out/public"
mkdir -p "$out/.next" && cp -r .next/static "$out/.next/static"
mkdir -p "$out/db" && cp db/schema.sql "$out/db/schema.sql"
cp docs/deploy-cpanel.md "$out/DEPLOY-CPANEL.md"
rm -f "$out"/.env "$out"/.env.* # never ship local secrets

mkdir -p dist
(cd "$out" && zip -qr ../../dist/ldp-crm-cpanel.zip . -x '*.map')
echo "Package ready: dist/ldp-crm-cpanel.zip ($(du -h dist/ldp-crm-cpanel.zip | cut -f1))"
