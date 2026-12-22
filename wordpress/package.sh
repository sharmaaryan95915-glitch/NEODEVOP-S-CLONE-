#!/bin/sh
# Builds dist/payandserve-crm.zip (plugin) and dist/payandserve-theme.zip (theme), ready for WordPress uploads.
set -e
cd "$(dirname "$0")"
mkdir -p ../dist
for d in payandserve-crm payandserve-theme; do
  rm -f ../dist/$d.zip
  zip -qr ../dist/$d.zip $d -x '*.DS_Store'
  echo "Built dist/$d.zip"
done
