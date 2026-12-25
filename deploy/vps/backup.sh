#!/usr/bin/env sh
# Cópia consistente do banco (API de backup do SQLite, com a loja no ar) e das fotos/vídeos.
# Uso na VPS: sh /opt/nardo-ecommerce/backup.sh
set -eu
umask 077
DIR=$(cd "$(dirname "$0")" && pwd)
KEEP=14
[ -f "$DIR/data/store.db" ] || exit 0
mkdir -p "$DIR/backups"
TMP=$(mktemp -d "$DIR/backups/.tmp.XXXXXX")
trap 'rm -rf "$TMP"' EXIT

python3 - "$DIR/data/store.db" "$TMP/store.db" <<'PY'
import sqlite3, sys
source = sqlite3.connect(f"file:{sys.argv[1]}?mode=rw", uri=True)
copy = sqlite3.connect(sys.argv[2])
source.backup(copy)
copy.execute("PRAGMA journal_mode = DELETE")
result = copy.execute("PRAGMA integrity_check").fetchone()[0]
if result != "ok":
    sys.exit(f"backup com problema: {result}")
PY

[ ! -d "$DIR/data/uploads" ] || cp -al "$DIR/data/uploads" "$TMP/uploads"
FILE="$DIR/backups/nardo-$(date +%Y%m%d-%H%M%S).tgz"
tar -czf "$FILE.part" -C "$TMP" .
mv "$FILE.part" "$FILE"
ls -1t "$DIR"/backups/nardo-*.tgz | tail -n +$((KEEP + 1)) | while read -r old; do rm -f "$old"; done
echo "backup $FILE"
