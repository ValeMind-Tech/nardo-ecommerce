---
name: Maré Premium
description: Loja de atacado Nardo e Vera, Aparecida, SP
colors:
  mist: "#edf3ff"
  ink: "#102652"
  muted: "#485774"
  surface: "#f9fbff"
  line: "#d6dfef"
  action: "#154cb8"
  deal: "#076739"
---

# Maré Premium

A loja recebe visitantes de Aparecida e revendedores que chegam pelo celular. A primeira tela apresenta o produto e seu preço. A partir daí, a pessoa pode explorar em vídeo, buscar por nome ou montar uma reposição em quantidade.

## Identidade

- Névoa é o tema único. O fundo fixo passa de azul claro a branco frio e lavanda. Preserve a cor clara inclusive em dispositivos no modo escuro.
- Use azul-marinho para texto e pedido, azul royal para ações e verde para desconto ou disponibilidade. Mantenha o logotipo oficial NV.
- Bricolage Grotesque nos títulos e Figtree na leitura e nos controles. Use números tabulares para preços e quantidades. Títulos de campanha têm entrelinha curta e pouco espaço entre letras.
- As definições de base ficam em src/app/globals.css. As cores, superfícies, dimensões e adaptações do Maré ficam em src/app/mare.css.

## Composição

O cabeçalho mantém busca, pedido, retirada e entrega visíveis. No desktop, as duas linhas ocupam 109 px para o cálculo do feed. No celular, a navegação inferior dá acesso às áreas principais. Preserve os nomes de cada ação para leitores de tela.

A vitrine alterna a cada oito segundos entre uma fotografia de ponta a ponta e uma campanha com vídeos ao lado. Abaixo de 671 px, empilhe os vídeos sob a campanha dividida. A altura do conjunto deve ser estável durante a troca. Reserve espaço à esquerda da imagem para o título no desktop e confira o recorte do produto no celular. Só a imagem inicial recebe prioridade alta no HTML. O preço vem do cadastro do produto.

Use cantos de 18 a 28 px em fotografias e superfícies maiores. Reserve os botões circulares para ações por ícone. Mantenha a faixa de vídeos diretamente sobre o degradê e os formulários sobre superfícies claras. A transparência do cabeçalho deve separar o conteúdo durante a rolagem.

## Descoberta e compra

- A vitrine em vídeo permite favoritar, abrir a prévia ou adicionar uma unidade. Identifique prévias criadas a partir de fotos. Preserve a pausa e a reprodução muda apenas quando visíveis.
- Explorar organiza vídeos em colunas com alturas variadas. O catálogo mantém linhas alinhadas para comparar preços. Mantenha nome e preço legíveis sem depender de passar o mouse.
- A página do produto começa com uma unidade. Os atalhos de 5, 10 e 20 definem a quantidade total. Permita editar o número e selecionar a variante antes de comprar.
- No carrinho, apresente os vistos na sessão ou os mais vendidos quando não houver histórico. Mostre quanto falta para o mínimo e as sugestões de complemento.
- O mínimo considera os produtos antes do cupom. No checkout, separe subtotal, desconto e total estimado. Na retirada, omita o endereço do cliente. A confirmação de estoque, frete e pagamento acontece pelo WhatsApp.

## Verificação

Execute npm test e npm run typecheck. Para testar o HTML, defina STATIC_EXPORT=true, execute npm run build e depois npm run test:static. Confira a página inicial, o catálogo, Explorar, o produto, o carrinho e o checkout em 320, 390, 768 e 1360 px. Teste foco por teclado, pausa da campanha e rolagem horizontal apenas dentro dos carrosséis. Use dados fictícios e pare antes de enviar mensagens reais.