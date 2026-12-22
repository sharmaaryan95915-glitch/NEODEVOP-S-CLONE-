#!/bin/sh
# Builds dist/payandserve-crm.zip, ready for WordPress > Plugins > Upload Plugin.
set -e
cd "$(dirname "$0")"
mkdir -p ../dist
rm -f ../dist/payandserve-crm.zip
zip -qr ../dist/payandserve-crm.zip payandserve-crm -x '*.DS_Store'
echo "Built dist/payandserve-crm.zip"
