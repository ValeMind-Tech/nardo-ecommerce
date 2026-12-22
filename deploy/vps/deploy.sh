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
# O arquivo fica fora da pasta copiada; criado dentro dela, o tar avisa que "." mudou durante a leitura.
TAR_PATH="../$TAR"
TAR_LIST="../$TAR.list"

rm -f "$TAR_PATH" "$TAR_LIST"
# Caminhos ancorados em "./": sem isso, --exclude=data também descartaria src/data.
tar --force-local \
  --exclude=./node_modules --exclude=./.next --exclude=./out --exclude=./data \
  --exclude=./.git --exclude=./.impeccable --exclude='*.tgz' \
  --exclude=./.env --exclude=./.env.local --exclude=./.env.*.local \
  -czf "$TAR_PATH" .

# Garante que o código-fonte de dados não foi junto com a pasta de dados da loja.
tar -tzf "$TAR_PATH" > "$TAR_LIST"
if ! grep -q '^\./src/data/products\.ts$' "$TAR_LIST" || grep -q '^\./data/' "$TAR_LIST"; then
  echo "Conteúdo do pacote inesperado (src/data ausente ou data incluída)." >&2
  rm -f "$TAR_PATH" "$TAR_LIST"
  exit 1
fi
rm -f "$TAR_LIST"

scp "$TAR_PATH" "$HOST:$DIR/"
rm -f "$TAR_PATH" nardo-src-*.tgz
scp deploy/vps/Caddyfile deploy/vps/docker-compose.yml "$HOST:$DIR/"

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
  docker compose -p nardo-ecommerce build nardo-app
  docker tag nardo-ecommerce-app:latest nardo-ecommerce-app:$SHA
  docker rm -f nardo-ecommerce-app nardo-ecommerce-web >/dev/null 2>&1 || true
  docker compose -p nardo-ecommerce up -d --remove-orphans
  # Recarrega o Caddyfile (montado como arquivo) e o upstream do proxy a cada publicacao.
  docker compose -p nardo-ecommerce restart nardo-web
  docker image prune -f >/dev/null 2>&1 || true
"
echo "publicado $SHA"
