# Inteligência de UX extraída: Mercado Livre + Airbnb → Atacado Nardo e Vera

Capturado em 06/12/2026, deslogado, em 1440 px no desktop e 390 px no celular.
Os canvases visuais estão em `taste/mercadolivre/` e `taste/airbnb/`.

**De onde vem cada coisa.** A home dos dois sites foi medida: fontes, cores, raios, sombras, transições e espaçamentos saíram do `digest.md`.
A busca e a listagem do Mercado Livre (`lista.mercadolivre.com.br`) bloqueiam robôs com uma tela de login. Por isso, os padrões de **listagem, ordenação, bloco de preço e parcelas** vêm do produto como ele é conhecido, não de medição. Eles estão marcados com ≈.

**Regra de ouro:** a ideia é roubar o *mecanismo*, nunca a *pele*. A loja continua com a paleta NV (navy `#0B1F4B`, royal `#164BB8`, dourado, promo `#F5C400`) e com Barlow. Nada de amarelo ML como fundo de header, nada de vermelho Airbnb.

---

## 1. Recomendação de produto

| Fonte | Mecanismo observado | Tradução para a NV, sem backend (17 SKUs, `localStorage`) |
|---|---|---|
| ML | Prateleiras com **motivo no título** ("Inspirado no último visto", "Mais vendidos", "Menos de R$100") | Toda prateleira diz *por que* está ali: "Porque você viu Capa MagSafe", "Mais saem na loja física", "Até R$ 20 para completar o pedido". |
| ML | Atalho "Frete grátis a partir de R$ 19" como meta de carrinho | **Fechador de pedido mínimo**: faltando R$ X para os R$ 150, mostrar os SKUs cujo preço × `minSuggestedQty` fica mais perto de X, sem passar muito. É o recomendador de maior conversão possível aqui. |
| ML ≈ | "Quem viu este produto também comprou" | **Matriz de afinidade entre categorias** declarada em `src/data/` (capas → películas e carregadores; perfumes → maquiagem; Bebê Reborn → acessórios). É editável pelo lojista e honesta: é regra de loja, não "IA". |
| Airbnb | "Destinos para você", "Muito procuradas em Guarujá": prateleira = filtro salvo | Cada prateleira vira **uma URL de catálogo filtrada** (`/catalogo?categoria=…&ordenar=…`). O título é um link e a seta leva ao catálogo completo. |
| Airbnb | Coração e Favoritos na barra inferior | **Lista de reposição**: o coração salva o SKU. A lista vira pedido com um toque ("Montar pedido com a lista"). |
| — | Recompra | **"Repor o que você levou"**: cada pedido enviado ao WhatsApp é guardado localmente. Na volta, aparece a prateleira de recompra com as quantidades anteriores. |

Sinais disponíveis hoje, sem inventar nada: categoria, preço, `compareAtPrice`, `badge`, `featured`, `inStock`, `minSuggestedQty`, itens vistos, itens no carrinho e pedidos anteriores (estes três locais).
**Proibido:** "X pessoas compraram hoje", "restam 2 unidades" e notas com estrelas. Não existem dados para isso (PRODUCT.md, *Evidence on Hand*).

## 2. Carrosséis

| | Mercado Livre | Airbnb | Decisão NV |
|---|---|---|---|
| Contêiner | Painel branco, raio 6, sombra `0 1px 2px rgba(0,0,0,.12)` sobre fundo `#ebebeb` | Sem caixa, a foto é o card (raio 20) | Sem caixa (estilo Airbnb). A foto 1:1 do produto carrega o card. Painel só na prateleira de "fechar pedido". |
| Cabeçalho | Título 16/20 600 + "Mostrar todas" em azul | Título 22/26 500 −0.02em + chip de seta 32 px + par ‹ › à direita | Título Barlow Condensed + seta-link para a URL filtrada + par ‹ › (desabilitado com opacidade .4 nas pontas) |
| Densidade | 5–6 cards por linha em 1180 px | 7 cards por linha em 1344 px; no celular, cerca de 1,8 card visível (*peek*) | Desktop com 5 cards (o preço precisa de largura). Celular com 2,2 cards visíveis, para o *peek* convidar ao swipe. |
| Navegação | Chevron redondo branco de 64 px sobreposto à borda | Paginação de uma tela por clique, `transform 250ms cubic-bezier(.2,0,0,1)` | `scroll-snap` nativo + botões que rolam uma página. Sem autoplay. Teclado e leitor de tela funcionam. |

## 3. Banners

- **ML:** um carrossel de banner promocional com pontos (8 slides) e, logo abaixo, uma **linha de cartões de atalho sobrepostos ao banner** (Frete grátis · Menos de R$100 · Mais vendidos), cada um com um verbo ("Mostrar produtos").
  É esse padrão que transforma o banner em navegação.
- **Airbnb:** não tem banner. A busca é o herói: um pill segmentado (Onde · Quando · Quem) com botão vermelho de 48 px.
- **Decisão NV:** manter **um** herói estático (o atual), sem carrossel com autoplay, e somar a ele a **faixa de atalhos de intenção** sobreposta ao herói: "Até R$ 20", "Kits de atacado", "Retire hoje em Aparecida", "Novidades da semana" e "Mais vendidos". Cada atalho leva a uma URL de catálogo filtrada, compartilhável em Stories.

## 4. Estratégia de ordenação

O padrão do ML é **"Mais relevantes"** (≈), com as opções Menor preço e Maior preço. Hoje o `filterProducts` da NV em "relevância" só põe `featured` primeiro.

Proposta de score determinístico e explicável, que roda em `src/lib/catalog.ts`:

```
score = 100·match_texto (nome > categoria > descrição > SKU exato = topo)
      +  30·inStock      (fora de estoque sempre no fim)
      +  20·badge "Mais Vendido"
      +  15·featured
      +  10·desconto%    (de compareAtPrice)
      +   8·afinidade com o que está no carrinho ou foi visto (local)
desempate: menor preço por unidade de atacado, depois nome
```

Opções expostas: **Relevância · Menor preço · Maior preço · Maior desconto · Novidades**.
A ordenação mora na URL (`?ordenar=`), como já acontece hoje. Os filtros aplicados aparecem como chips removíveis com "Limpar filtros", e há uma contagem de resultados (padrão ML).

## 5. Experiência

- **Barra inferior no celular** (Airbnb): Início · Buscar · Lista · Pedido (com o total). O tráfego vem do Instagram, em tela de celular, e o polegar alcança tudo.
- **Chip fosco sobre a foto** (Airbnb: branco 80% + `blur(32px)`, 11–12 px 600, raio 14), para "Mais vendido na loja" e "Novidade". Substitui os badges coloridos que competem com o preço.
- **Bloco de preço** (ML ≈): preço antigo riscado 12 px → preço 24 px com centavos elevados → "−40%" na cor promo → linha "R$ X a partir de N un." (preço por unidade de atacado). Tudo em `tabular-nums`.
- **Abas de departamento com ícone ilustrado + sublinhado ativo** (Airbnb). Já existem os medalhões dourados: transformá-los em barra de abas *sticky* no catálogo.
- **Movimento:** só `transform` e cor, 250 ms `cubic-bezier(.2,0,0,1)`, toque com escala .96. Nada pulsa e nada tem autoplay.

## 6. Não copiar

Amarelo como fundo de página, o vermelho do Airbnb, prateleiras com caixa e sombra em tudo, banners de carrossel com autoplay, contadores de urgência falsos, notas e estrelas sem avaliações reais, parcelamento (não há gateway na v1), logos, nomes, fotos ou textos das duas marcas.
