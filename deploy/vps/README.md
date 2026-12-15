# Deploy da loja dinâmica (VPS)

O site agora é um Next.js com banco SQLite e uploads, servido por um container Node atrás do Caddy.
O deploy envia o código, monta a imagem na VPS e reinicia o app. Banco e arquivos enviados ficam em
`/opt/nardo-ecommerce/data` e sobrevivem aos deploys.

## Primeira configuração (uma vez)

1. Crie o arquivo de ambiente na VPS com o usuário e a senha do painel:

   ```sh
   ssh root@179.198.100.185
   cd /opt/nardo-ecommerce
   printf 'ADMIN_USERNAME=%s\nADMIN_NAME=%s\nADMIN_PASSWORD=%s\nADMIN_SECRET=%s\n' \
     'nardo' 'Atacado Nardo e Vera' 'SUA-SENHA-FORTE' "$(openssl rand -hex 32)" > .env
   chmod 600 .env
   ```

   O usuário é criado no banco no primeiro acesso ao painel. Depois disso, a senha pode ser
   trocada em **Minha conta**, dentro do painel — mudar `ADMIN_PASSWORD` no `.env` não altera
   a senha de um usuário que já existe. Para zerar o acesso, apague `data/store.db` e configure de novo.

2. Crie a pasta de dados:

   ```sh
   mkdir -p /opt/nardo-ecommerce/data
   ```

3. Confira a rede externa usada pelo proxy da hospedagem:

   ```sh
   docker network ls | grep frilapp_default
   ```

   Se o nome for outro, ajuste `docker-compose.yml`.

4. Rode o primeiro deploy a partir do repositório local:

   ```sh
   sh deploy/vps/deploy.sh
   ```

## Acessos

- Loja: `https://nardoevera.valemind.tech/`
- Painel: `https://nardoevera.valemind.tech/admin`
- Entre com o `ADMIN_USERNAME` e a `ADMIN_PASSWORD` configurados no `.env` da VPS. Depois, troque a senha em **Minha conta**.
- O proxy da hospedagem já entrega o site em HTTPS; por isso o `.env` usa `COOKIE_SECURE=1`.
- Os serviços no `docker-compose.yml` usam nomes únicos (`nardo-app`, `nardo-web`) para não colidir com o serviço `app` de outro projeto na rede `frilapp_default`.

## Rotina

- Para publicar mudanças: `sh deploy/vps/deploy.sh` (o script usa o commit atual).
- Backup do banco e das fotos: copie `/opt/nardo-ecommerce/data` (o SQLite fica em `data/store.db`).
- Para voltar uma versão: marque a imagem antiga como `latest` e suba só o app:
  `docker tag nardo-ecommerce-app:<sha> nardo-ecommerce-app:latest && docker compose -p nardo-ecommerce up -d nardo-app`.
- Logs: `docker logs -f nardo-ecommerce-app`.
