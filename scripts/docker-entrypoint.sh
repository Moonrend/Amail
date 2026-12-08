#!/bin/sh
set -e

# Start as root only to hand the data directory to the unprivileged `node` user.
if [ "$(id -u)" = "0" ]; then
  data_dir="$(dirname "${DB_PATH:-/data/amail.db}")"
  mkdir -p "$data_dir"
  chown -R node:node "$data_dir"
  exec su-exec node "$@"
fi

exec "$@"
