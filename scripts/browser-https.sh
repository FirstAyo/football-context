#!/bin/sh
set -eu
mkdir -p "$HOME/.pki/nssdb"
certutil -N -d "sql:$HOME/.pki/nssdb" --empty-password
certutil -A -d "sql:$HOME/.pki/nssdb" -n identity-test-ca -t 'C,,' -i /certificates/caddy/pki/authorities/local/root.crt
exec npm run test:e2e -- "$@"
