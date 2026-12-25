#!/usr/bin/env sh
# Cópia consistente do banco (API de backup do SQLite, com a loja no ar) e das fotos/vídeos.
# Uso na VPS: sh /opt/nardo-ecommerce/backup.sh
set -eu
umask 077
DIR=$(cd "$(dirname "$0")" && pwd)
KEEP=14
DB="$DIR/data/store.db"
[ -f "$DB" ] || exit 0
mkdir -p "$DIR/backups"
FILE="$DIR/backups/nardo-$(date +%Y%m%d-%H%M%S).tgz"
TMP=$(mktemp -d "$DIR/.backup.XXXXXX")
trap 'rm -rf "$TMP" "$FILE.part"' EXIT
chown --reference="$DB" "$TMP"

# Links físicos: não ocupam espaço nem perdem o arquivo se ele for apagado no meio da cópia.
# Antes e depois do banco, para toda foto citada nele estar no pacote mesmo que seja trocada agora.
link_uploads() { [ ! -d "$DIR/data/uploads" ] || cp -alf "$DIR/data/uploads" "$TMP/"; }

link_uploads
python3 - "$DB" "$TMP/store.db" <<'PY'
import os, sqlite3, sys
# Lê como o dono do banco: um arquivo -wal criado pelo root impediria a loja de gravar.
owner = os.stat(sys.argv[1])
if os.getuid() == 0:
    os.setgid(owner.st_gid)
    os.setuid(owner.st_uid)
source = sqlite3.connect(f"file:{sys.argv[1]}?mode=rw", uri=True)
copy = sqlite3.connect(sys.argv[2])
source.backup(copy)
source.close()
copy.execute("PRAGMA journal_mode = DELETE")
result = copy.execute("PRAGMA integrity_check").fetchone()[0]
copy.close()
if result != "ok":
    sys.exit(f"backup com problema: {result}")
PY
link_uploads

tar -czf "$FILE.part" -C "$TMP" .
mv "$FILE.part" "$FILE"
ls -1t "$DIR"/backups/nardo-*.tgz | tail -n +$((KEEP + 1)) | while read -r old; do rm -f "$old"; done
echo "backup $FILE"
