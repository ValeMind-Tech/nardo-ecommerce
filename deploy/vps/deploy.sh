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
scp deploy/vps/Caddyfile deploy/vps/docker-compose.yml deploy/vps/backup.sh "$HOST:$DIR/"

ssh "$HOST" "set -e; cd $DIR
  if [ ! -f .env ]; then echo 'Falta $DIR/.env com ADMIN_PASSWORD e ADMIN_SECRET' >&2; exit 1; fi
  mkdir -p data data/uploads
  chown -R 1000:1000 data
  rm -rf app.new; mkdir app.new
  tar -xzf nardo-src-$SHA.tgz -C app.new
  rm nardo-src-$SHA.tgz
  rm -rf app.old
  if [ -d app ]; then mv app app.old; fi
  mv app.new app
  # Guarda uma cópia dos dados e a imagem atual antes de trocar de versão.
  sh backup.sh
  PREV=\$(docker inspect -f '{{.Image}}' nardo-ecommerce-app 2>/dev/null || true)
  # A loja antiga continua no ar durante a montagem; se a montagem falhar, nada muda.
  docker compose -p nardo-ecommerce build nardo-app
  docker tag nardo-ecommerce-app:latest nardo-ecommerce-app:$SHA
  docker compose -p nardo-ecommerce up -d --remove-orphans
  # Recarrega o Caddyfile (montado como arquivo) e o upstream do proxy a cada publicacao.
  docker compose -p nardo-ecommerce restart nardo-web

  ok=''
  for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
    if docker exec nardo-ecommerce-web wget -q -O /dev/null http://127.0.0.1/catalogo; then ok=1; break; fi
    sleep 2
  done
  if [ -z \"\$ok\" ]; then
    echo 'A versao nova nao respondeu.' >&2
    docker logs --tail 40 nardo-ecommerce-app >&2
    if [ -n \"\$PREV\" ]; then
      echo 'Voltando para a versao anterior.' >&2
      docker tag \$PREV nardo-ecommerce-app:latest
      docker compose -p nardo-ecommerce up -d nardo-app
      docker compose -p nardo-ecommerce restart nardo-web
    fi
    exit 1
  fi
  docker image prune -f >/dev/null 2>&1 || true
"
echo "publicado $SHA"
