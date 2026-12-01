# Ativos fotográficos

**Ingredientes: fotografias reais** (geradas por IA, originais, 4–6 variações por ingrediente) em
`ingredients/<id>-<n>.webp`, já ativas no manifesto.

**Massa: foto fornecida pela pizzaria** (`pizza/dough-tradicional.webp`), tirada em 3/4 e endireitada
para vista de cima com `scripts/unwarp_dough.py`. Massa fina e integral usam a mesma foto com tom próprio
até terem fotos dedicadas.

**Molhos e queijo derretido: ainda provisórios** (desenhados por código em `src/engine/procedural/`).
O site mostra o selo "Molhos provisórios" enquanto isso.

## Como as fotos foram feitas (repetível)

1. Gerar a foto vista de cima sobre **fundo azul puro (#0040FF)** — nenhum alimento é azul, o recorte fica limpo.
2. Recortar com `scripts/key_assets.py` (requer `pip install numpy pillow scipy`):
   - folha com 4 ingredientes (um por quadrante):
     `python3 scripts/key_assets.py pieces folha.png saida/ pepperoni,calabresa,mussarela,bacon 4,4,4,4`
   - uma pizza inteira centralizada: `python3 scripts/key_assets.py disc pizza.png saida/ dough-tradicional`
3. Copiar para `public/assets/...` e marcar `provided: true` no manifesto.

Prompt-base usado para a massa (trocar o trecho do recheio para cada molho):
> Professional food photography shot perfectly straight down from directly above: a single round
> Neapolitan pizza base, puffy airy cornicione crust lightly golden with a few leopard char spots, the
> flat center is plain pale dough with NO sauce, NO cheese and NO toppings. Perfectly circular,
> centered, fills about 92% of the frame. Background: perfectly flat, uniform, seamless solid pure
> saturated blue (#0040FF). Soft even diffused daylight, no cast shadow. Ultra realistic.

Para trocar por fotografias reais:

1. Salve o arquivo **exatamente** no caminho da tabela.
2. Em `src/engine/assets/manifest.ts`, mude `provided: false` → `true` na entrada correspondente.
3. Pronto — o motor carrega a foto e mantém o placeholder só se o arquivo falhar.

Formato: **WebP com transparência** (PNG também funciona), vista **de cima**, luz suave vinda do canto
superior esquerdo, sem sombra projetada (o motor aplica a sombra).

## Ingredientes — uma peça isolada por arquivo (256 × 256 px) ✅ já fornecidos

Recortada justa, centralizada, fundo transparente. O motor gira, escala e espalha as peças.

| Arquivo | Conteúdo |
|---|---|
| `ingredients/pepperoni.webp` | 1 fatia de pepperoni |
| `ingredients/calabresa.webp` | 1 rodela de calabresa |
| `ingredients/mussarela.webp` | 1 pedaço de mussarela fresca |
| `ingredients/parmesao.webp` | 1 punhadinho de parmesão ralado |
| `ingredients/bacon.webp` | 1 tira de bacon (horizontal) |
| `ingredients/cebola.webp` | 1 anel de cebola roxa |
| `ingredients/tomate.webp` | 1 rodela de tomate |
| `ingredients/azeitona.webp` | 1 rodela de azeitona preta |
| `ingredients/cogumelos.webp` | 1 lâmina de cogumelo (corte longitudinal) |
| `ingredients/milho.webp` | 1 grão de milho |
| `ingredients/manjericao.webp` | 1 folha de manjericão (horizontal) |
| `ingredients/rucula.webp` | 1 folha de rúcula (horizontal) |

## Molhos — círculo espalhado (1024 × 1024 px)

O círculo de molho deve tocar as bordas da imagem; fundo transparente fora dele.

`sauces/tomate.webp` · `sauces/pesto.webp` · `sauces/branco.webp` · `sauces/picante.webp`

## Massa, borda e queijo (1024 × 1024 px, transparente)

| Arquivo | Conteúdo |
|---|---|
| `pizza/dough-tradicional.webp` | Disco de massa com borda, sem molho; a pizza toca as bordas da imagem |
| `pizza/dough-fina.webp` | Idem, massa fina (borda baixa) |
| `pizza/dough-integral.webp` | Idem, massa integral |
| `pizza/crust-catupiry.webp` | Só o anel da borda recheada com catupiry |
| `pizza/crust-cheddar.webp` | Só o anel da borda recheada com cheddar |
| `pizza/cheese-base.webp` | Mussarela derretida espalhada em círculo (usada na pizza assada) |

## Cena (opcional)

`packaging/table.webp` (bancada inox com farinha, 1600 px) e `packaging/box-open.webp`
(caixa aberta vazia, 1400 px) — hoje gerados por código/CSS.
