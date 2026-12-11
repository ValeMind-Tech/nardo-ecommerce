# Brief: loja com cara de grande marketplace

## Objetivo do dono da loja
O cliente (Atacado Nardo e Vera, atacado físico em Aparecida/SP, venda pelo Instagram e fechamento no WhatsApp) quer que a loja fique "muito mais parecida com os grandes e-commerces": Mercado Livre, Shopee, TikTok Shop, e a navegação do Airbnb. Ele pediu literalmente para "copiar" esses sites. Os vídeos (já prontos) agradaram e ficam. O comprador está no celular, vindo do Instagram, e já usa esses apps todo dia: a familiaridade é o objetivo.

## O que copiar e o que não copiar
- COPIAR: estrutura, densidade, hierarquia, componentes e comportamento (faixa de topo com busca larga, chão cinza com painéis brancos, carrosséis dentro de painéis, card de produto com preço de centavos sobrescritos e "% OFF" verde, cards de atalho sobrepostos ao banner, grade de categorias com imagem, ícones redondos de atalho no celular, painel "Oferta do dia", página de produto com galeria à esquerda e caixa de compra à direita, filtros à esquerda no catálogo, barra fixa de compra no celular como a Shopee, abas de categoria com ícone e sublinhado como o Airbnb).
- NÃO COPIAR: logos, nomes, textos, fotos, ilustrações e o amarelo do Mercado Livre como cor de marca. A faixa de topo usa o cobalto da marca NV (`bg-cobalt-900`), no papel que o amarelo tem no Mercado Livre. Ação primária em `bg-cobalt-700` (papel do azul do Mercado Livre).
- Nada inventado: sem "+10mil vendidos", estrelas, avaliações, contadores de urgência, frete grátis ou parcelamento (a loja não tem gateway nem frete grátis). Os fatos reais: retirada na loja 7 dias por semana, delivery em Aparecida e Guaratinguetá, pedido mínimo de atacado R$ 150, fechamento no WhatsApp, pagamento Pix/cartão/dinheiro combinado na loja. Use exatamente esses.

## Referências (abra e olhe antes de codar)
- `.taste-tmp/refs/ml-home-mobile-full.png` (Mercado Livre, home no celular, capturada hoje do navegador do usuário)
- `.taste-tmp/refs/ml-home-desktop-1.png`, `-2.png`, `-3.png` (Mercado Livre desktop 1440)
- `.taste-tmp/refs/airbnb-home-desktop.png`, `airbnb-home-phone.png`
- `taste/mercadolivre/index.html` (valores medidos: chão #ebebeb, painel branco raio 6 sombra 0 1px 2px rgba(0,0,0,.12), Proxima Nova 14/18, títulos 16-20 600, preço 24 400 com centavos 12 sobrescritos, botão quieto com fundo azul 15%) e `taste/airbnb/index.html` (abas com ícone e sublinhado, chip fosco sobre foto, prateleira com título + seta)
- `taste/UX-INTELIGENCIA.md`
- Shopee bloqueou o acesso (tela anti-robô) e o TikTok Shop não foi aberto: use o padrão conhecido (feed vertical já existe em /videos; barra fixa de compra no celular; selo de vídeo no card).

## Tokens (já no `src/app/globals.css`, não edite esse arquivo)
- `bg-mk-ground` #ebebeb (chão de toda página), `.mk-panel` (painel branco raio 6, sombra 1px), `text-mk-ink` #1a1a1a, `text-mk-soft` #666, `border-mk-line` #e5e5e5, `text-mk-deal` #00843f (desconto, "Retire hoje"), `bg-mk-hot` #c2410c (só o selo "MAIS VENDIDO", texto branco), `bg-mk-action-tint` (botão quieto), cobalto da marca (`cobalt-950..50`), `bg-whatsapp` só em ação que abre o WhatsApp.
- Fonte: Figtree (`font-sans`) para tudo, inclusive títulos (16-24px, peso 600), como o Mercado Livre. Não use `font-display`/Bricolage nas telas que você reescrever. Sem caixa alta com espaçamento largo, exceto o selo curto "MAIS VENDIDO" (11px bold, como o Mercado Livre).
- Preço: use `<Price value compareAt size="sm|md|lg" />` de `src/components/ui/Price.tsx` em todo lugar que mostra preço de produto.
- Raio: 6px em painéis e cards, 4px em botões e campos, círculo só nos ícones de atalho.

## Regras que não se quebram
- pt-BR, nenhum travessão (o caractere em dash) em texto nenhum.
- Contraste AA, alvo de toque >= 44px, foco visível, `prefers-reduced-motion` respeitado (carrossel de banner não troca sozinho com movimento reduzido e sempre tem botão de pausar).
- Toda imagem/vídeo com width/height; imagens de produto via `withBasePath()` de `src/lib/assets.ts`.
- Não quebrar: carrinho, medidor de pedido mínimo (`TesseraMeter`, pode reestilizar como barra de progresso de marketplace se quiser, mantendo 10 segmentos e o texto "Faltam R$ X"), fechador de pedido mínimo, lista (coração), vídeos (`InlineVideo`, selo "Prévia"), feed `/videos`, busca e filtros pela URL, export estático (Suspense em useSearchParams).
- Não edite arquivos fora da sua lista. Erros de `tsc` em arquivos de outro agente não são seus: diga no relatório.
- Comentário só para um porquê não óbvio.
