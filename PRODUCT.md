# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: Next.js (App Router) + TypeScript + Tailwind CSS v4 + lucide-react, deploy target Vercel, GitHub repo https://github.com/ValeMind-Tech/nardo-ecommerce.

## Users

- **Revendedores, lojistas e feirantes (Atacado):** compram em volume para revenda no Vale do Paraíba e região; precisam navegar rápido por categorias de alto giro, comparar preços unitários de atacado, montar uma lista de reposição no celular e fechar o pedido pelo WhatsApp sem burocracia.
- **Compradores locais e visitantes/romeiros de Aparecida-SP:** buscam presentes, capas personalizadas (como modelos de Nossa Senhora Aparecida), eletrônicos, perfumes árabes e brinquedos com retirada fácil na loja física ou entrega regional.

## Product Purpose

Substituir a dependência exclusiva de um catálogo genérico externo (Kyte) e atendimentos manuais soltos no Instagram por um e-commerce MVP próprio com a identidade oficial do Atacado Nardo e Vera. Sucesso significa o cliente chegar do `@atacado_nardoevera`, encontrar os produtos em segundos no celular, montar o carrinho com clareza do pedido mínimo de atacado e enviar um pedido completo e estruturado para o WhatsApp `(12) 99725-7113`.

## Positioning

Atacado físico consolidado em Aparecida/SP (próximo à Feira Livre e Basílica, ~30 mil seguidores no Instagram) com variedade real de mercadorias de giro rápido — de capas personalizadas religiosas e eletrônicos a perfumes árabes, Bebê Reborn, maquiagem e ferramentas — unindo preço de atacado transparente com atendimento humano imediato via WhatsApp e retirada 7 dias por semana.

## Operating Context

- Tráfego predominantemente mobile originado de Reels e Link na Bio do Instagram `@atacado_nardoevera`.
- Loja física: Rua Felipe Pedroso, Nº 130 – Ponte Alta, Aparecida/SP.
- Horário: Segunda a Sábado das 8h às 17h; Domingo das 8h às 14h.
- Modalidades no MVP: retirada na loja física, delivery regional (Aparecida e Guaratinguetá sob consulta/pedido mínimo) e envio para outras cidades a combinar no WhatsApp.
- Fechamento no MVP sem gateway de pagamento online: envio de pedido estruturado para o WhatsApp oficial `(12) 99725-7113`.

## Capabilities and Constraints

- Catálogo filtrável por categoria, busca textual, destaques e ordenação com URL compartilhável para Stories/WhatsApp.
- Página de produto com variantes (modelo/cor/kit), atalhos rápidos de quantidade para atacado (`+1`, `+5`, `+10`) e botão de dúvida direta no WhatsApp.
- Carrinho persistente em `localStorage` com barra de progresso para pedido mínimo de atacado (configurável em `src/data/store.ts`, padrão inicial R$ 150,00 — marcado para ajuste pelo lojista).
- Checkout enxuto que gera resumo estruturado formatado para WhatsApp (`wa.me/5512997257113`) com opção de copiar o resumo.
- Dados no MVP estruturados localmente em TypeScript (`src/data/`) com camada de repositório isolada (`src/lib/catalog.ts`) pronta para migração futura a Postgres/Blob e painel admin na Fase 2.
- Sem gateway de pagamento online na v1 (decisão confirmada pelo usuário).

## Brand Commitments

- Nome oficial: **Atacado Nardo e Vera**.
- Logo oficial fornecida pelo usuário: monograma entrelaçado **NV** em azul royal e dourado metálico, com tipografia **ATACADO** (azul royal) e **NARDO E VERA** (dourado).
- Assinatura visual existente no Instagram `@atacado_nardoevera`: ícones line-art dourados em medalhões azul royal para categorias e comunicação direta de preço de atacado.
- Idioma: Português do Brasil (`pt-BR`), moeda `BRL` (`R$`).

## Evidence on Hand

- Logo oficial do cliente (`media-src/brand/logo-nv.png`; o site usa `public/brand/logo-nv.webp`, extraída da imagem enviada removendo o anel de stories do Instagram).
- Dados públicos verificados do perfil `@atacado_nardoevera` (endereço, horários, categorias reais, posicionamento e WhatsApp `(12) 99725-7113`).
- Ausências explícitas que não devem ser inventadas como fato histórico: depoimentos fictícios, CNPJ não informado e tabela oficial completa de SKUs/preços reais (os produtos iniciais do MVP são itens representativos realistas das categorias da loja, claramente configuráveis em `src/data/products.ts`).

## Product Principles

1. **Velocidade de catálogo no celular primeiro:** cada clique a menos entre o Instagram e o botão "Enviar pedido no WhatsApp" aumenta a conversão.
2. **Preço e condição de atacado sem mistério:** valor unitário, subtotal e progresso do pedido mínimo sempre visíveis e alinhados numericamente.
3. **Presença física como prova de confiança:** endereço em Aparecida/SP, horários reais (incluindo domingo) e atendimento humano visíveis sem poluir o catálogo.
4. **Arquitetura pronta para crescer sem retrabalho:** dados e formatação desacoplados para plugar banco de dados, admin e Pix na Fase 2.

## Accessibility & Inclusion

- Contraste mínimo WCAG AA (≥ 4.5:1 em texto normal, ≥ 3:1 em títulos/ícones), atenção especial ao dourado (nunca dourado claro sobre fundo branco para texto legível).
- Alvos de toque ≥ 44×44px no mobile, navegação por teclado e `focus-visible` estilizado na paleta da marca.
