#!/usr/bin/env sh
# Publica o build estático na VPS: build -> pacote -> nova pasta em releases/ -> troca o link current.
# A troca é atômica e o container não reinicia; versões antigas ficam em releases/ para voltar.
# Uso (na raiz do repo): sh deploy/vps/deploy.sh   (precisa de acesso SSH root@179.198.100.185)
set -e
HOST=root@179.198.100.185
DIR=/opt/nardo-ecommerce
SHA=$(git rev-parse --short HEAD)

STATIC_EXPORT=true npx next build
tar --force-local -czf "nardo-$SHA.tgz" -C out .
scp "nardo-$SHA.tgz" "$HOST:$DIR/"
rm "nardo-$SHA.tgz"
scp deploy/vps/Caddyfile deploy/vps/docker-compose.yml "$HOST:$DIR/"
ssh "$HOST" "set -e; cd $DIR; R=www/releases/$SHA; rm -rf \$R; mkdir -p \$R; tar -xzf nardo-$SHA.tgz -C \$R; rm nardo-$SHA.tgz;
  ln -sfn releases/$SHA www/current.tmp && mv -T www/current.tmp www/current;
  docker compose -p nardo-ecommerce up -d; docker exec nardo-ecommerce-web caddy reload --config /etc/caddy/Caddyfile;
  ls -1t www/releases | tail -n +6 | sed 's#^#www/releases/#' | xargs -r rm -rf"
echo "publicado $SHA"
