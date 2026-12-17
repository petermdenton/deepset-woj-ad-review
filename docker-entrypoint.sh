#!/bin/sh
set -eu
data_dir="${DATA_DIR:-/data}"
mkdir -p "$data_dir"
cd /app
if [ "$(id -u)" = "0" ]; then
  chown -R node:node "$data_dir"
  exec su --preserve-environment -s /bin/sh node -c 'exec npm run start'
fi
exec npm run start
