# Atacado Nardo e Vera — E-Commerce

Loja virtual do **Atacado Nardo e Vera** (Aparecida/SP), em Next.js (App Router), TypeScript, Tailwind CSS v4, SQLite e painel administrativo próprio. O catálogo filtrável, o carrinho com pedido mínimo de atacado e o fechamento da compra continuam direto no WhatsApp.

## Funcionalidades

- **Home da Loja (`/`):** Hero acima da dobra, medalhões de departamentos, vitrine de Mais Vendidos, Combos/Novidades e seção da loja física.
- **Catálogo Filtrável (`/catalogo`):** Busca por nome/SKU, filtro por departamento e ordenação sincronizados via URL.
- **Página de Produto (`/produto/[slug]`):** Seletor de variantes, quantidade com atalhos de atacado, dúvida direta no WhatsApp e produtos relacionados.
- **Carrinho + Checkout WhatsApp (`/checkout`):** Carrinho persistente, progresso do pedido mínimo, retirada/delivery/envio e mensagem formatada para o WhatsApp da loja. Cada pedido enviado fica registrado no banco para o painel.
- **Painel da Loja (`/admin`):** Login por usuário e senha (senha com hash, troca em Minha conta), dashboard de vendas (hoje, semana com comparação, ticket médio, peças, clientes, mais vendidos e gráfico de 7/14/30 dias), pedidos recebidos com status, vitrine (oferta do dia e ordem), produtos com filtros e upload de foto, categorias, cupons, campanhas, vídeos e ajustes da loja.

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
