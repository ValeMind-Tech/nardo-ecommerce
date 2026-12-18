# Atacado Nardo e Vera — E-Commerce

Loja virtual do **Atacado Nardo e Vera** (Aparecida/SP), em Next.js (App Router), TypeScript, Tailwind CSS v4, SQLite e painel administrativo próprio. O catálogo filtrável, o carrinho com pedido mínimo de atacado e o fechamento da compra funcionam pelo WhatsApp e, quando o Mercado Pago está configurado, também com pagamento online (Checkout Pro, Pix e cartão).

## Funcionalidades

- **Home da Loja (`/`):** Hero acima da dobra, medalhões de departamentos, vitrine de Mais Vendidos, Combos/Novidades e seção da loja física.
- **Catálogo Filtrável (`/catalogo`):** Busca por nome/SKU, filtro por departamento e ordenação sincronizados via URL.
- **Página de Produto (`/produto/[slug]`):** Seletor de variantes, quantidade com atalhos de atacado, dúvida direta no WhatsApp e produtos relacionados.
- **Carrinho + Checkout (`/checkout`):** Carrinho persistente, progresso do pedido mínimo, retirada/delivery/envio. Com o Mercado Pago configurado, o cliente paga online por Checkout Pro (Pix, cartão ou boleto), Pix transparente (QR Code na loja) ou cartão transparente (Brick), ou envia o pedido pelo WhatsApp. Cada pedido fica registrado no banco para o painel.
- **Acompanhamento do pedido (`/pedido/[id]?token=...`):** Página protegida por token com status do pagamento, QR Code Pix, pagamento com cartão, resumo do pedido e atualização automática quando o Mercado Pago confirma.
- **Painel da Loja (`/admin`):** Login por usuário e senha (senha com hash, troca em Minha conta), dashboard de vendas (hoje, semana com comparação, ticket médio, peças, clientes, mais vendidos e gráfico de 7/14/30 dias), pedidos com status de pagamento e estorno, pagamentos (Mercado Pago, teste de conexão, eventos do webhook), vitrine (oferta do dia e ordem), produtos com filtros e upload de foto, categorias, cupons, campanhas, vídeos, aparência e ajustes da loja.

## Pagamento online (Mercado Pago)

Sem credenciais, a loja funciona normalmente só com o pedido pelo WhatsApp. Para ativar o pagamento online, preencha no `.env` do servidor (veja `.env.example`):

- `MERCADOPAGO_ACCESS_TOKEN` — Access Token da conta (obrigatório para ativar).
- `MERCADOPAGO_PUBLIC_KEY` — Public Key da mesma conta (habilita o cartão transparente/Brick).
- `MERCADOPAGO_WEBHOOK_SECRET` — assinatura secreta do webhook (recomendado; valida o header `x-signature`).
- `SITE_URL` — endereço público do site, usado nos links de retorno e no webhook (ex.: `https://nardoevera.valemind.tech`).

A URL do webhook é `https://SEU-SITE/api/payments/mercadopago/webhook` (evento **Pagamentos**). O painel em **Pagamentos** mostra o status das credenciais, testa a conexão e lista os eventos recebidos. A validação e a ativação no checkout também podem ser vistas passo a passo nessa tela.

Para testar sem dinheiro real, use as credenciais do ambiente **Teste** da aplicação e a conta de teste comprador com os cartões de teste do Mercado Pago (o Checkout Pro usa sempre o `init_point` retornado pela preferência, também no teste). O Pix em ambiente de teste normalmente não conclui o pagamento; para validá-lo, ative o ambiente **Produção**, faça um Pix real de valor baixo e estorne pelo painel em **Pedidos**. Ativar produção é autoatendimento em **Credenciais → Produção → Ativar ambiente de produção** (setor, site e termos); a conta precisa estar verificada e apta a receber, seja pessoal (CPF) ou Conta Negócio.

Para testar o fluxo completo localmente **sem conta no Mercado Pago**, rode `node scripts/mock-mercadopago.mjs` e suba o dev com `MERCADOPAGO_ACCESS_TOKEN=TEST-local`, `MERCADOPAGO_WEBHOOK_SECRET=segredo-local`, `MERCADOPAGO_API_BASE=http://127.0.0.1:4010` e `SITE_URL=http://localhost:3000` (o cabeçalho do script explica como simular Pix, cartão e estorno). Nunca use `MERCADOPAGO_API_BASE` em produção.

## Como rodar localmente

```bash
npm install
npm run dev
```

Acesse a loja em `http://localhost:3000` e o painel em `http://localhost:3000/admin`.
Em desenvolvimento a senha padrão do painel é `nardo2026`; para produção defina `ADMIN_PASSWORD` e `ADMIN_SECRET` (veja `.env.example`).

Para build de produção:

```bash
npm run build
npm run start
```

## Banco de dados e uploads

- Na primeira execução o banco `data/store.db` é criado e preenchido a partir dos dados de `src/data/*.ts`.
- Fotos e vídeos enviados pelo painel ficam em `data/uploads` e são servidos por `/media/...`.
- A pasta `data/` não vai para o Git. Faça backup dela no servidor.
- Depois do primeiro seed, os dados de `src/data` continuam servindo apenas de conteúdo inicial e de base para os testes.

## Deploy

O site roda como aplicação Next.js dinâmica em Docker na VPS, com Caddy na frente e a pasta `data/` persistida.
As instruções estão em [deploy/vps/README.md](./deploy/vps/README.md).

## Documentação de Produto e Design

- [PRODUCT.md](./PRODUCT.md) — contexto e verdades do negócio
- [DESIGN.md](./DESIGN.md) — tokens visuais, tipografia e padrões de interface
