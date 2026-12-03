# Design System — Atacado Nardo e Vera

Documentação dos tokens visuais, tipografia, componentes e regras de composição aplicadas no MVP do e-commerce do **Atacado Nardo e Vera**, alinhadas às diretrizes das skills **Impeccable** e **Inspo**.

---

## 1. Direção Visual e Estratégia de Cor (*Committed Light + Authority Navy*)

A loja opera predominantemente em smartphones a partir do Instagram `@atacado_nardoevera`, sob luz ambiente variada (lojas, feiras, transporte). Por isso, o catálogo usa base clara de alto contraste para valorizar as fotos dos produtos, ancorada por blocos institucionais em azul marinho profundo (`#0B1F4B`), ações primárias em azul royal (`#164BB8`) e acentos metálicos dourados (`#C99A2E` / `#E8C563`) derivados diretamente da logo NV e dos destaques do Instagram.

### Paleta de Tokens (`src/app/globals.css`)

| Token | Hex | Função | Contraste / Regra |
|---|---|---|---|
| `--nv-canvas` | `#F8FAFC` | Fundo global das páginas | Base clara para catálogos longos |
| `--nv-surface` | `#FFFFFF` | Cards de produto, modais, formulários | Elevação limpa com borda `--nv-border` |
| `--nv-subtle` | `#EEF2F8` | Faixas secundárias e hover suave | Separação sem poluição visual |
| `--nv-border` | `#DCE4F0` | Divisores e contornos padrão | Substitui sombras excessivas |
| `--nv-navy` | `#0B1F4B` | Topbar, Hero, bloco loja física, Footer, texto principal | Contraste AAA sobre branco/canvas |
| `--nv-navy-ink` | `#C9DAF9` | Texto secundário sobre `--nv-navy` | Tintado do azul (nunca cinza neutro sobre fundo colorido) |
| `--nv-blue` | `#164BB8` | CTAs primários, medalhões NV, filtros ativos | Hover `#103A94` |
| `--nv-gold` / `--nv-gold-bright` | `#C99A2E` / `#E8C563` | Bordas de medalhões, ícones line-art, acentos sobre marinho | Texto escuro `#0B1F4B` sobre dourado; texto sobre claro usa `#8A6412` |
| `--nv-promo` | `#F5C400` | CTA principal do Hero e badges de oferta | Sempre combinado com texto `#0B1F4B` (contraste > 10:1) |
| `--nv-whatsapp` | `#15803D` | Ações de fechamento e atendimento no WhatsApp | Hover `#166534`, contraste AA com branco |

---

## 2. Tipografia

Fontes carregadas via `next/font/google` (`src/app/layout.tsx`):

- **Display / Títulos (`--font-display`):** `Barlow Condensed` (700, 800), caixa alta, `letter-spacing: -0.015em` e `text-wrap: balance` em `h1`, `h2`, `h3`.
- **UI / Corpo / Preços (`--font-sans`):** `Barlow` (400, 500, 600, 700).
- **Alinhamento Numérico:** `.tabular-nums` (`font-variant-numeric: tabular-nums`) obrigatório em preços em R\$, SKUs, percentuais de desconto, contadores do carrinho e subtotais.

---

## 3. Composição e Ritmo (Regras Inspo)

- **Hero acima da dobra (`heroGuidance`):** A dobra inicial (`1280×800`) contém header, título principal, proposta, CTAs primário e WhatsApp, garantias essenciais e fotografia de vitrine (`4:3`) sem overflow vertical.
- **Ritmo de seções (`spacingGuidance`):**
  - Vertical: `.nv-section` (`clamp(4.5rem, 7vw, 6.25rem)`) e `.nv-section-tight` (`clamp(3rem, 5vw, 4.5rem)`).
  - Horizontal: `.nv-container` (`max-width: 80rem`, `padding-inline: clamp(1.25rem, 3vw, 2rem)`) declara apenas `padding-inline`, preservando sempre o espaçamento vertical das seções.

---

## 4. Vocabulário de Componentes Proprietários

- **Medalhões de Departamento (`CategoryMedallions`):** Círculos `#164BB8` com borda `2px #E8C563`, anel suave `#E9F0FD` e ícones `lucide-react` (`strokeWidth: 1.65`) em dourado — tradução direta dos Destaques do `@atacado_nardoevera`.
- **Card de Produto (`ProductCard`):** Foto `1:1` sem texto sobreposto, badges de status/desconto, SKU tabular, preço em `Barlow Condensed`, botão direto `+ Adicionar` e link de detalhes. Sem cards aninhados.
- **Carrinho Lateral (`CartDrawer`):** Barra de progresso ao vivo para o pedido mínimo de atacado (`STORE.wholesaleMinOrder`), controle de quantidade e encaminhamento direto para `/checkout`.
- **Superfícies do Navegador:** `::selection`, `caret-color`, `:focus-visible`, `text-underline-offset` e scrollbars tematizados na paleta NV.
