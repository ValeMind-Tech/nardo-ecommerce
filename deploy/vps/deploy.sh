#!/usr/bin/env sh
# Publica a loja dinâmica na VPS: envia o código, monta a imagem Docker e reinicia o app.
# O banco e os uploads ficam em /opt/nardo-ecommerce/data e não são tocados no deploy.
# Uso (na raiz do repo): sh deploy/vps/deploy.sh
# Requer acesso SSH root@179.198.100.185.
set -e
HOST=root@179.198.100.185
DIR=/opt/nardo-ecommerce
SHA=$(git rev-parse --short HEAD)
TAR="nardo-src-$SHA.tgz"
TAR_PATH="../$TAR"

# Só vai para o ar o que está em commit: a marca da imagem sempre diz a verdade e nenhum .env entra no pacote.
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "Há mudanças sem commit. Faça o commit antes de publicar." >&2
  exit 1
fi
git archive --format=tar.gz -o "$TAR_PATH" HEAD

scp "$TAR_PATH" "$HOST:$DIR/"
rm -f "$TAR_PATH"
ssh "$HOST" "mkdir -p $DIR/new"
scp deploy/vps/Caddyfile deploy/vps/docker-compose.yml deploy/vps/backup.sh deploy/vps/release.sh "$HOST:$DIR/new/"

ssh "$HOST" "sh $DIR/new/release.sh $SHA"
echo "publicado $SHA"
