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
   a senha de um usuário que já existe. Se a senha for perdida, apague só o
   usuário do painel (**nunca** `data/store.db`: ele guarda produtos e pedidos). O próximo login recria o
   usuário com a `ADMIN_PASSWORD` do `.env`:

   ```sh
   cd /opt/nardo-ecommerce && sh backup.sh
   docker exec nardo-ecommerce-app node -e "require('better-sqlite3')('/data/store.db').exec('DELETE FROM admin_users')"
   ```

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

## Pagamento online (Mercado Pago)

O checkout aceita pagamento online quando o Access Token do Mercado Pago está no `.env` e a opção está ligada em
**Painel → Pagamentos**. Sem as credenciais, o site continua só com o pedido pelo WhatsApp.

1. No Mercado Pago Developers, abra sua aplicação em **Suas integrações → Credenciais** e copie **Access Token** e
   **Public Key** do ambiente escolhido (o token de teste pode começar com `TEST-` ou `APP_USR-`, conforme o produto; vale
   o ambiente que aparece selecionado no painel).
   - **Teste (sem dinheiro real):** credenciais do ambiente Teste, conta de teste comprador e cartões de teste. O Checkout
     Pro e o cartão são validados assim; o Pix em teste normalmente não conclui pagamento — valide o Pix com um valor real
     baixo em produção e estorne em **Pedidos**.
   - **Produção (receber de verdade):** em Credenciais → Produção, clique em **Ativar ambiente de produção**, informe setor
     e site, aceite os termos e copie as chaves. Não é uma aprovação manual do Mercado Pago, mas a conta precisa estar
     ativa/verificada e apta a receber (conta pessoal com CPF ou Conta Negócio).
2. Acrescente ao `/opt/nardo-ecommerce/.env` (sem espaços em volta do `=`):

   ```sh
   MERCADOPAGO_ACCESS_TOKEN=SEU_ACCESS_TOKEN
   MERCADOPAGO_PUBLIC_KEY=SUA_PUBLIC_KEY
   MERCADOPAGO_WEBHOOK_SECRET=SUA_ASSINATURA_SECRETA
   SITE_URL=https://nardoevera.valemind.tech
   ```

3. No Mercado Pago, em **Suas integrações → Webhooks**, cadastre a URL
   `https://nardoevera.valemind.tech/api/payments/mercadopago/webhook`, marque o evento **Pagamentos** e copie a
   assinatura secreta para `MERCADOPAGO_WEBHOOK_SECRET`. A própria tela **Painel → Pagamentos** mostra a URL e testa a conexão.
4. Recarregue o app para ler o novo `.env` (sem rebuildar a imagem e sem tocar no banco):

   ```sh
   cd /opt/nardo-ecommerce
   docker compose -p nardo-ecommerce up -d --force-recreate nardo-app
   ```

5. Abra **Painel → Pagamentos**, clique em **Testar conexão** e faça um pagamento de teste. O pedido aparece em
   **Pedidos** com o status do Mercado Pago (aguardando, pago, recusado, em análise ou estornado) e o botão
   **Estornar pagamento** para pagamentos aprovados.

Observações:

- O valor pago online é o total dos produtos (com cupom, se houver); o frete continua combinado com a loja pelo WhatsApp.
- O webhook confere a assinatura `x-signature`, busca o pagamento na API oficial e só atualiza o pedido se o
  `external_reference`, o valor e a moeda (BRL) baterem. A mesma verificação roda ao abrir a página do pedido, então o
  status aparece mesmo se o webhook atrasar.
- Pedidos online só entram no faturamento do dashboard depois de aprovados. Cancelar um pedido com pagamento pendente
  cancela também o pagamento no Mercado Pago; para cancelar um pedido já pago, estorne primeiro.
- `SITE_URL` pode ficar de fora do `.env`: nesse caso a loja usa o host da requisição. `MERCADOPAGO_API_BASE` existe
  apenas para testes locais (simulador) e não deve ser definido em produção.

## Rotina

- Para publicar mudanças: `sh deploy/vps/deploy.sh` (o script usa o commit atual).
- Backup do banco e das fotos: `sh /opt/nardo-ecommerce/backup.sh`, todo dia às 3h (o deploy instala
  `/etc/cron.d/nardo-backup`) e antes de cada deploy. Guarda as 14 cópias mais recentes em `/opt/nardo-ecommerce/backups`. Não copie `store.db` direto: parte dos dados fica no arquivo `-wal`.
  Esse backup fica na mesma VPS; mantenha também uma cópia fora dela.
- Para restaurar:

  ```sh
  cd /opt/nardo-ecommerce
  docker stop nardo-ecommerce-app
  mv data data.antes && mkdir data
  tar -xzf backups/ARQUIVO.tgz -C data
  chown -R 1000:1000 data
  docker start nardo-ecommerce-app
  docker restart nardo-ecommerce-web   # sem isto as fotos continuam vindo da pasta antiga
  ```
- Para voltar uma versão: marque a imagem antiga como `latest` e suba só o app:
  `docker tag nardo-ecommerce-app:<sha> nardo-ecommerce-app:latest && docker compose -p nardo-ecommerce up -d nardo-app`.
- Logs: `docker logs -f nardo-ecommerce-app`.
