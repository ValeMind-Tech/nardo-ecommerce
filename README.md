# Atacado Nardo e Vera — E-Commerce MVP

Loja virtual MVP do **Atacado Nardo e Vera** (Aparecida/SP), desenvolvida em Next.js (App Router), TypeScript e Tailwind CSS v4, com catálogo filtrável por URL, carrinho persistente com barra de pedido mínimo de atacado e fechamento estruturado direto no WhatsApp.

## Funcionalidades do MVP

- **Home da Loja (`/`):** Hero acima da dobra, medalhões de departamentos (inspirados nos Destaques do `@atacado_nardoevera`), vitrine de Mais Vendidos, Combos/Novidades e seção da loja física em Aparecida/SP.
- **Catálogo Filtrável (`/catalogo`):** Busca por nome/SKU, filtro por departamento e ordenação sincronizados via URL (prontos para compartilhar em Stories e WhatsApp).
- **Página de Produto (`/produto/[slug]`):** Seletor de variantes, controle de quantidade com atalhos de atacado (`5 un`, `10 un`, `20 un`), botão de dúvida direta no WhatsApp e produtos relacionados.
- **Carrinho Lateral + Checkout WhatsApp (`/checkout`):** Persistência local (`localStorage`), progresso do pedido mínimo de atacado, escolha entre Retirada na Loja / Delivery Regional / Envio e geração automática de mensagem formatada para `wa.me/5512997257113` com cópia rápida do resumo.

## Como rodar localmente

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000`.

Para build de produção:

```bash
npm run build
npm run start
```

## Onde editar dados da loja e produtos

- **Configurações da loja (WhatsApp, endereço, horários, pedido mínimo):** `src/data/store.ts`
- **Departamentos / categorias:** `src/data/categories.ts`
- **Catálogo de produtos:** `src/data/products.ts`
- **Formatação da mensagem do WhatsApp:** `src/lib/whatsapp.ts`

## Documentação de Produto e Design

- [PRODUCT.md](./PRODUCT.md) — contexto e verdades do negócio
- [DESIGN.md](./DESIGN.md) — tokens visuais, tipografia e padrões de interface
