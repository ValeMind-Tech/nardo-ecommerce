---
name: Atacado Nardo e Vera
description: Loja de atacado de Aparecida/SP montada como o painel de azulejo da Basílica.
colors:
  cobalt-950: "#0a1c4e"
  cobalt-900: "#12307a"
  cobalt-800: "#183c94"
  cobalt-700: "#1f4fd1"
  cobalt-600: "#2a5fe6"
  cobalt-200: "#c7d3f5"
  cobalt-100: "#e3e9f9"
  cobalt-50: "#f1f4fc"
  gold-300: "#e8c96f"
  gold-500: "#c49a2c"
  gold-800: "#6e5110"
  brick-600: "#9a4527"
  brick-50: "#fbefe9"
  ink: "#0e1a3a"
  ink-soft: "#46506a"
  porcelain: "#f4f5f8"
  grout: "#cdd4e2"
  glaze-white: "#ffffff"
  whatsapp: "#127a3a"
  whatsapp-dark: "#0e6230"
typography:
  display:
    fontFamily: "Bricolage Grotesque, Figtree, system-ui, sans-serif"
    fontSize: "clamp(2.3rem, 5.2vw, 4.5rem)"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Bricolage Grotesque, Figtree, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Bricolage Grotesque, Figtree, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  price:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 800
    lineHeight: 1
    fontFeature: "tnum"
  body:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.625
    fontFeature: "ss01"
  label:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.25
rounded:
  meter-sm: "2px"
  meter: "3px"
  chip: "4px"
  tile: "6px"
  grout-bed: "9px"
  full: "9999px"
spacing:
  grout: "3px"
  container-inline: "clamp(1.25rem, 3vw, 2rem)"
  section: "clamp(4rem, 7vw, 6.5rem)"
  section-tight: "clamp(2.75rem, 5vw, 4rem)"
  container-max: "80rem"
components:
  button-primary:
    backgroundColor: "{colors.cobalt-900}"
    textColor: "{colors.glaze-white}"
    rounded: "{rounded.tile}"
    height: "44px"
    typography: "{typography.label}"
  button-primary-hover:
    backgroundColor: "{colors.cobalt-700}"
  button-primary-active:
    backgroundColor: "{colors.cobalt-950}"
  button-gold-focal:
    backgroundColor: "{colors.gold-500}"
    textColor: "{colors.cobalt-950}"
    rounded: "{rounded.tile}"
    height: "52px"
    padding: "0 28px"
  button-gold-focal-hover:
    backgroundColor: "{colors.gold-300}"
  button-whatsapp:
    backgroundColor: "{colors.whatsapp}"
    textColor: "{colors.glaze-white}"
    rounded: "{rounded.tile}"
    height: "48px"
    padding: "0 20px"
  button-whatsapp-hover:
    backgroundColor: "{colors.whatsapp-dark}"
  department-tile:
    backgroundColor: "{colors.cobalt-800}"
    textColor: "{colors.glaze-white}"
    rounded: "{rounded.tile}"
  department-tile-hover:
    backgroundColor: "{colors.cobalt-700}"
  product-piece:
    backgroundColor: "{colors.glaze-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.tile}"
    padding: "12px"
  discount-badge:
    backgroundColor: "{colors.brick-600}"
    textColor: "{colors.glaze-white}"
    rounded: "{rounded.chip}"
    padding: "4px 8px"
  input-search:
    backgroundColor: "{colors.porcelain}"
    textColor: "{colors.ink}"
    rounded: "{rounded.tile}"
    height: "48px"
  category-tab-active:
    backgroundColor: "{colors.glaze-white}"
    textColor: "{colors.cobalt-900}"
    rounded: "{rounded.chip}"
    height: "44px"
---

# Design System: Atacado Nardo e Vera

## Overview

**Creative North Star: "Mosaico da Basílica"**

A loja é montada como o painel de azulejo da Basílica de Aparecida: cada produto, departamento e atalho é uma tessela assentada em rejunte. O cobalto não é cor de destaque, é o campo; ele é dono de regiões inteiras (faixa do topo, herói, painel de departamentos, cabeçalho do catálogo, cabeçalho do carrinho, rodapé) e tem matéria própria, uma trama quase invisível de quadrados claros que faz o azul parecer azulejo e não cor chapada. Sobre esse campo e sobre a porcelana clara das áreas de compra, as fotos ficam em peças brancas esmaltadas.

A densidade é de balcão de atacado: grades de quatro ou cinco peças, preços grandes e tabulares, unidade e SKU sempre visíveis. O ouro em folha é raro de propósito; ele marca a peça focal e a conquista do pedido mínimo. O sistema recusa a vitrine de marketplace: nada de cartões flutuando soltos com sombra difusa em fundo branco; as peças se tocam através de um rejunte visível de 3px.

**Key Characteristics:**
- Campo cobalto com trama de tesselas como região, nunca como faixa decorativa.
- Peças brancas de raio 6px com brilho de esmalte no topo, assentadas em rejunte de 3px.
- Ouro em folha só na peça focal e no medidor completo.
- Bricolage Grotesque extrabold no display, Figtree no texto, números tabulares em todo preço.
- Medidor de pedido mínimo em dez tesselas como assinatura recorrente.

## Colors

Um azul de azulejo dominante, porcelana fria nas áreas de compra, ouro raro e tijolo funcional.

### Primary
- **Cobalto do Painel** (cobalt-900): o campo. Fundo de topo, herói, painel de departamentos, cabeçalho do catálogo, cabeçalho do carrinho e rodapé; também o botão primário "Adicionar" e o botão do pedido no cabeçalho.
- **Cobalto Esmaltado** (cobalt-800): tesselas sobre o campo (departamentos, atalhos do herói, abas de departamento, menu móvel). Alterna com uma variação manual de esmalte no painel de departamentos.
- **Cobalto Rejunte Escuro** (cobalt-950): o rejunte sob peças assentadas no campo, o texto sobre ouro e os números de preço.
- **Cobalto Vivo** (cobalt-700): hover de botões e tesselas, estado ativo, anel de foco, tesselas acesas do medidor em fundo claro, coração salvo.
- **Cobalto Névoa** (cobalt-200, cobalt-100, cobalt-50): texto secundário sobre o campo (200 e 100), tesselas acesas do medidor em fundo escuro (200), hovers suaves em superfícies claras (50).

### Secondary
- **Ouro em Folha** (gold-500): a peça focal. Botão "Ver o catálogo" do herói, tessela central do mais vendido, medidor completo, anel do selo do logo sobre cobalto.
- **Ouro Claro** (gold-300): hover das peças de ouro, rótulo "Atacado" do logo e texto de mínimo atingido sobre cobalto, seleção de texto, anel de foco dentro do campo cobalto (legibilidade).
- **Ouro Velho** (gold-800): o mesmo papel do ouro claro quando o fundo é claro (rótulo "Atacado" do logo, texto de mínimo atingido), com contraste suficiente para texto.

### Tertiary
- **Tijolo** (brick-600, brick-50): desconto em primeiro lugar (selo "−N%" na foto). O build também usa o tijolo para a mensagem de erro do checkout e o hover do botão de remover item; fora disso, não aparece.
- **Verde WhatsApp** (whatsapp, whatsapp-dark): exclusivo dos botões que abrem o WhatsApp com pedido montado (carrinho, checkout, catálogo vazio, seção da loja). É a cor do canal, não da marca.

### Neutral
- **Tinta** (ink): texto principal.
- **Tinta Suave** (ink-soft): texto de apoio, unidade, SKU, preço riscado, ícones neutros.
- **Porcelana** (porcelain): fundo da página e fundo das fotos enquanto carregam.
- **Rejunte** (grout): leito das grades claras, bordas de campo de busca, divisórias, tesselas apagadas do medidor.
- **Branco Esmaltado** (glaze-white): as peças. Toda foto de produto, card e painel de checkout é branco.

### Named Rules
**The Folha de Ouro Rule.** O ouro aparece só no CTA "Ver o catálogo" do herói, no "Adicionar ao pedido" de cada vídeo do feed, na tessela central do mais vendido, no medidor completo, no rótulo "Atacado" do logo e na seleção de texto (mais o anel de foco dentro do campo cobalto, por legibilidade). Uma nova tela ganha no máximo uma peça de ouro, e só se for a ação focal.

**The Campo Rule.** O cobalto ocupa regiões inteiras de borda a borda, sempre com a trama de tesselas. Não existe cartão azul solto numa página clara.

**The Canal Rule.** O verde é do WhatsApp e só aparece em ação que de fato abre o WhatsApp.

## Typography

**Display Font:** Bricolage Grotesque (com Figtree e system-ui de reserva), pesos 500 a 800, optical sizing automático, tracking -0.025em.
**Body Font:** Figtree (com system-ui), pesos 400 a 800, stylistic set ss01 ativo no corpo.

**Character:** A Bricolage extrabold tem o peso de letreiro pintado de loja, larga e um pouco irregular; a Figtree é limpa e redonda o bastante para tabela de preço lida no celular.

### Hierarchy
- **Display** (800, clamp de 2.3rem a 4.5rem, entrelinha 0.98): título do herói em branco sobre o campo. O H1 do catálogo usa clamp(2.4rem, 5vw, 4rem) e o do produto clamp(2rem, 3.6vw, 2.9rem), em cobalto 900.
- **Headline** (800, 2.25rem subindo a 3rem, entrelinha 1.02): títulos de seção ("Oito departamentos, um balcão", "Seu pedido chega pronto no nosso WhatsApp"). Prateleiras usam 1.75rem a 2.1rem.
- **Title** (700, 1.125rem a 1.5rem): nome do departamento na tessela, títulos de bloco no checkout.
- **Price** (Figtree 800, tabular, 1.4rem no card, 2.4rem no produto, entrelinha 1): todo preço em cobalto 950.
- **Body** (400, 15px a 17px, entrelinha relaxada): descrições com no máximo 60ch; 17px nas aberturas de seção.
- **Label** (600 a 700, 11px a 14px): botões, rótulos de lista de definição em cobalto 700, selos de produto, contagens. Sem caixa alta e sem tracking aberto em lugar nenhum.

### Named Rules
**The Tabular Rule.** Todo número que é dinheiro, quantidade, contagem ou SKU usa algarismos tabulares.

**The Caixa Baixa Rule.** O sistema não tem texto em caixa alta espaçada; hierarquia vem de peso e tamanho.

## Layout

Contêiner de até 80rem com respiro lateral clamp(1.25rem, 3vw, 2rem). Seções respiram clamp(4rem, 7vw, 6.5rem) na vertical; prateleiras usam a versão apertada clamp(2.75rem, 5vw, 4rem). Composições largas usam grade de 12 colunas: herói 6 + 6 com o painel de tesselas à direita, departamentos 4 + 8, loja 5 + 7, produto 6 + 6 com a foto fixa.

O ritmo interno é o rejunte: 3px entre peças e 3px de borda no leito. Grades de catálogo vão de 2 colunas no celular a 4 no desktop; prateleiras rolam na horizontal com snap, mostrando 2.15 peças no celular, 3.2 no tablet e 5 no desktop, para a peça cortada anunciar a rolagem. Abaixo de 1024px uma barra de abas fixa no rodapé (Início, Vídeos, Catálogo, Lista, Pedido com valor) e o corpo ganha folga inferior de 4.5rem mais a área segura. Na página de produto a barra de abas dá lugar à barra de compra (Perguntar no WhatsApp, Adicionar ao pedido); em /videos o feed ocupa a tela inteira acima dela, sem cabeçalho nem rodapé. O cabeçalho fica fixo só no desktop.

## Elevation & Depth

A profundidade é de azulejo, não de papel flutuante. Peças têm um brilho de esmalte interno no topo e, quando estão soltas, uma sombra curta e baixa de assentamento. Peças dentro do rejunte não têm sombra própria; o rejunte é que afunda, com sombra interna. Sombras grandes são exceção: o painel do herói (que é a peça focal da home) e a gaveta do carrinho.

### Shadow Vocabulary
- **Esmalte de peça solta** (`inset 0 1px 0 rgb(255 255 255 / 0.9), 0 1px 0 rgb(10 28 78 / 0.06), 0 10px 22px -16px rgb(10 28 78 / 0.45)`): painéis do checkout e do produto, botões de seta das prateleiras.
- **Esmalte de peça assentada** (`inset 0 1px 0 rgb(255 255 255 / 0.9), inset 0 -1px 0 rgb(10 28 78 / 0.06)`): cards de produto no rejunte.
- **Rejunte claro** (`inset 0 1px 2px rgb(10 28 78 / 0.18)`) e **rejunte escuro** (`inset 0 1px 3px rgb(0 0 0 / 0.45)`): o leito afundado.
- **Esmalte cobalto** (`inset 0 1px 0 rgb(255 255 255 / 0.14)`): tesselas cobalto sobre o campo.

### Named Rules
**The Assentado Rule.** Peça no rejunte não tem sombra externa nem borda própria; o que separa uma peça da outra é o rejunte.

## Shapes

Quadrado de azulejo com canto levemente quebrado: raio de 6px em toda peça, botão, campo e tessela. O leito do rejunte tem 9px (6px mais os 3px de borda) para o canto acompanhar a peça. Selos e abas usam 4px; as tesselas do medidor, 3px (2px no tamanho pequeno). Círculo só no selo do logo, nos contadores de aba e no botão de salvar. Tesselas de departamento e a peça de ouro do herói são quadradas (proporção 1:1), assim como todas as fotos de produto.

## Components

### Buttons
Peças cheias, firmes, sem gradiente.
- **Shape:** raio de peça (6px), altura de 44px a 52px.
- **Primary:** cobalto 900 com texto branco 600 ("Adicionar", "Buscar", pedido no cabeçalho); hover em cobalto 700, ativo em cobalto 950.
- **Focal:** ouro em folha com texto cobalto 950 em 700, 52px de altura, brilho interno no topo; hover em ouro claro. Uma por tela, no máximo.
- **WhatsApp:** verde do canal com texto branco, hover no verde escuro.
- **Ghost sobre o campo:** borda branca a 30%, texto branco; hover com borda cheia e fundo branco a 10%.
- **Focus:** contorno de 2px em cobalto 700 com afastamento de 3px; dentro do campo cobalto o contorno vira ouro claro.

### Chips
- **Selos de produto:** branco a 95% com texto cobalto 900 em 700, 11px, raio 4px ("Mais vendido", "Novidade"). Desconto em tijolo 600 com texto branco, só a partir de 15%.
- **Abas de departamento:** assentadas num leito de rejunte escuro; ativa em branco com texto cobalto 900, inativa em cobalto 800 a 80% com texto cobalto 100.

### Cards / Containers
- **Card de produto:** peça assentada branca, foto quadrada no topo com zoom lento de 1.05 no hover, nome em 600, preço tabular em 800, unidade e SKU em tinta suave, botão primário de largura total. Botão de salvar circular sobre a foto.
- **Painel solto:** peça esmaltada com padding de 20px a 24px (checkout, bloco de compra do produto).
- **Leito de rejunte:** fundo grout (ou cobalto 950 no campo) com 3px de borda e 3px de vão; abriga grades, prateleiras, abas e a foto do produto.

### Inputs / Fields
- **Style:** fundo porcelana, borda de rejunte de 1px, raio 6px, 48px de altura, ícone de lupa em tinta suave; sobre o campo cobalto o campo é branco e sobe para 56px.
- **Focus:** borda em cobalto 700 e fundo branco.
- **Error:** mensagem em bloco tijolo 50 com texto tijolo 600.

### Navigation
- **Faixa do topo:** campo cobalto de 36px com estado da loja calculado no horário de Aparecida, endereço, pedido mínimo e Instagram em cobalto 100.
- **Barra principal:** branco a 95% com desfoque, logo, busca, links em 600 tinta suave (ativo em cobalto 900 sublinhado em cobalto 700 com 2px) e o botão do pedido com o medidor pequeno.
- **Celular:** menu de departamentos abre como campo cobalto com tesselas em duas colunas; barra de abas inferior com ícone e rótulo de 11px, ativo em cobalto 700.

### Medidor de Tesselas (assinatura)
Dez tesselas de R$ 15 cada até o mínimo de R$ 150. Apagadas em rejunte (ou branco a 15% sobre cobalto), acesas em cobalto 700 (ou cobalto 200 sobre cobalto); ao bater o mínimo a fileira inteira vira ouro em folha. Cada tessela que acende entra com a animação de assentamento: de escala 0.6 e brilho 1.6 até o normal, em 420ms na curva de esmalte cubic-bezier(0.16, 1, 0.3, 1). Aparece no cabeçalho (inclusive no celular), na página de produto (somando a linha atual), no carrinho e no checkout. Tem papel de barra de progresso com texto acessível do valor que falta.

### Estado da Loja
Quadradinho de 8px (aceso em branco ou cobalto 700 quando aberta, cobalto 200 a 50% quando fechada) seguido do texto do estado real, atualizado a cada minuto.

### Vídeo
Todo vídeo toca mudo, em loop e só quando 60% dele está na tela; com redução de movimento nada toca sozinho e aparece o botão de play. Vídeo de origem "preview" (montado da foto do produto) leva sempre o selo "Prévia" onde toca ou é listado. No card o vídeo entra por cima da foto (toque: quando visível; mouse: no hover ou foco); no feed só o item ativo toca.

## Do's and Don'ts

### Do:
- **Do** dar ao cobalto 900 regiões inteiras, sempre com a trama de tesselas do campo.
- **Do** assentar grades, prateleiras e grupos de ações num leito de rejunte de 3px, com peças de raio 6px.
- **Do** usar algarismos tabulares em todo preço, quantidade e SKU, com o preço em Figtree 800 cobalto 950.
- **Do** mostrar o Medidor de Tesselas em toda superfície que decide o pedido (cabeçalho, produto, carrinho, checkout).
- **Do** animar só com a curva de esmalte cubic-bezier(0.16, 1, 0.3, 1) e respeitar a redução de movimento.

### Don't:
- **Don't** usar ouro fora da peça focal, do medidor completo, do logo e da seleção; uma tela nova tem no máximo uma peça de ouro.
- **Don't** usar o tijolo como cor de marca ou destaque; ele é desconto (e, no build atual, erro e remoção).
- **Don't** usar o verde em nada que não abra o WhatsApp.
- **Don't** dar borda ou sombra externa a peças dentro do rejunte, nem montar cartões soltos com sombra difusa estilo marketplace.
- **Don't** escrever rótulos em caixa alta espaçada acima dos títulos; o título de seção começa direto em Bricolage.
