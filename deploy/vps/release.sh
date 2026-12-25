#!/usr/bin/env sh
# Roda na VPS, chamado pelo deploy.sh: monta a versão nova, troca e volta sozinho se ela não responder.
set -eu
SHA=$1
DIR=$(cd "$(dirname "$0")/.." && pwd)
cd "$DIR"
P=nardo-ecommerce

if [ ! -f .env ]; then echo "Falta $DIR/.env com ADMIN_PASSWORD e ADMIN_SECRET" >&2; exit 1; fi
mkdir -p data/uploads
chown -R 1000:1000 data
rm -rf app.new; mkdir app.new
tar -xzf "nardo-src-$SHA.tgz" -C app.new
rm "nardo-src-$SHA.tgz"

# Valida o proxy e monta a imagem com a loja antiga ainda no ar: se algo falhar aqui, nada muda.
docker run --rm -v "$DIR/new/Caddyfile:/etc/caddy/Caddyfile:ro" caddy:2-alpine caddy validate --config /etc/caddy/Caddyfile
docker build -t "$P-app:$SHA" app.new
cp new/backup.sh backup.sh
sh backup.sh
echo "0 3 * * * root sh $DIR/backup.sh >> /var/log/nardo-backup.log 2>&1" > /etc/cron.d/nardo-backup

healthy() {
  for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
    docker exec nardo-ecommerce-web wget -q -T 5 -O /dev/null http://127.0.0.1/catalogo && return 0
    sleep 2
  done
  return 1
}
start() {
  docker compose -p $P up -d --remove-orphans && docker compose -p $P restart nardo-web && healthy
}

PREV=$(docker inspect -f '{{.Image}}' nardo-ecommerce-app 2>/dev/null || true)
# Primeira instalação: ainda não existe configuração anterior para guardar.
[ -f Caddyfile ] || cp new/Caddyfile Caddyfile
[ -f docker-compose.yml ] || cp new/docker-compose.yml docker-compose.yml
cp Caddyfile Caddyfile.prev
cp docker-compose.yml docker-compose.prev.yml

swap() {
  cp new/Caddyfile Caddyfile && cp new/docker-compose.yml docker-compose.yml && docker tag "$P-app:$SHA" "$P-app:latest"
}

if ! { swap && start; }; then
  echo "A versão nova não respondeu. Voltando para a anterior." >&2
  docker logs --tail 40 nardo-ecommerce-app >&2 || true
  docker logs --tail 20 nardo-ecommerce-web >&2 || true
  cp Caddyfile.prev Caddyfile
  cp docker-compose.prev.yml docker-compose.yml
  if [ -n "$PREV" ]; then docker tag "$PREV" "$P-app:latest"; fi
  if start; then echo "Versão anterior de volta no ar." >&2; else echo "ATENÇÃO: a versão anterior também não respondeu." >&2; fi
  exit 1
fi

rm -rf app.old
if [ -d app ]; then mv app app.old; fi
mv app.new app
docker image prune -f >/dev/null 2>&1 || true
