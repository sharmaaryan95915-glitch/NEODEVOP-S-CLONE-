#!/bin/sh
# Builds, ready for WordPress uploads:
#   dist/payandserve-theme.zip  the CRM as a theme (the whole site becomes the CRM)
#   dist/payandserve-crm.zip    the CRM as a plugin (CRM at /crm, any theme for the rest of the site)
set -e
cd "$(dirname "$0")"
mkdir -p ../dist
rm -f ../dist/payandserve-crm.zip ../dist/payandserve-theme.zip
zip -qr ../dist/payandserve-crm.zip payandserve-crm -x '*.DS_Store'
tmp=$(mktemp -d)
cp -R payandserve-theme "$tmp/payandserve-theme"
mkdir -p "$tmp/payandserve-theme/crm"
cp -R payandserve-crm/includes payandserve-crm/templates payandserve-crm/assets "$tmp/payandserve-theme/crm/"
(cd "$tmp" && zip -qr payandserve-theme.zip payandserve-theme -x '*.DS_Store')
mv "$tmp/payandserve-theme.zip" ../dist/
rm -rf "$tmp"
echo "Built dist/payandserve-crm.zip and dist/payandserve-theme.zip"
