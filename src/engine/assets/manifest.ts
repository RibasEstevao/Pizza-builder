import type { IngredientId, SauceId } from '../../types/ingredient';
import type { CrustId, DoughId } from '../../types/pizza';

/**
 * CATÁLOGO DE ATIVOS FOTOGRÁFICOS
 * ------------------------------------------------------------------
 * Cada entrada relaciona uma peça visual ao arquivo esperado em /public.
 * Enquanto `provided` for false, o motor usa o placeholder PROCEDURAL
 * (desenhado por código) — nenhuma requisição é feita para o arquivo.
 *
 * Para usar uma fotografia real:
 *   1. Salve o arquivo exatamente no caminho indicado em `file`.
 *   2. Mude `provided` para true.
 * Nada mais precisa mudar no motor. Especificações em public/assets/README.md.
 */

export type AssetKey =
  | `ingredient:${IngredientId}`
  | `sauce:${SauceId}`
  | `dough:${DoughId}`
  | `crust:${CrustId}`
  | 'cheese:base'
  | 'scene:table'
  | 'packaging:box';

export interface AssetSpec {
  /** Arquivo principal (ou o padrão dos arquivos quando há variações). */
  file: string;
  /** Variações fotográficas (ex.: 4 fatias diferentes de pepperoni). */
  files?: string[];
  provided: boolean;
  description: string;
  /** Só para massas: raio do miolo plano (onde vai o molho) em fração do raio externo. */
  edible?: number;
  /** Só para massas: tonalidade aplicada sobre a foto (permite derivar massas da mesma foto). */
  tint?: 'none' | 'integral' | 'fina';
  /** Tamanho recomendado em pixels (lado maior). */
  size: number;
  /** Variações na mesma imagem? Para ingredientes, use várias peças e o motor sorteia rotações. */
  transparent: boolean;
}

/** Ingrediente com N fotos de peças isoladas: /assets/ingredients/<id>-1.webp … <id>-N.webp */
/** Caminho público respeitando o endereço base do site (ex.: GitHub Pages em /Pizza-builder/). */
const asset = (path: string) => `${import.meta.env.BASE_URL}assets/${path}`;

const ing = (id: IngredientId, label: string, variants = 4): [AssetKey, AssetSpec] => [
  `ingredient:${id}`,
  {
    file: asset(`ingredients/${id}-1.webp`),
    files: Array.from({ length: variants }, (_, i) => asset(`ingredients/${id}-${i + 1}.webp`)),
    provided: true,
    description: `${label} — UMA peça isolada, vista de cima, fundo transparente, centralizada e cortada justa`,
    size: 256,
    transparent: true,
  },
];

const sauce = (id: SauceId, label: string): [AssetKey, AssetSpec] => [
  `sauce:${id}`,
  {
    file: asset(`sauces/${id}.webp`),
    provided: false,
    description: `${label} espalhado em círculo, vista de cima, fundo transparente (o círculo deve tocar as bordas da imagem)`,
    size: 1024,
    transparent: true,
  },
];

export const ASSETS: Record<AssetKey, AssetSpec> = Object.fromEntries([
  ing('pepperoni', 'Fatia de pepperoni'),
  ing('calabresa', 'Rodela de calabresa'),
  ing('mussarela', 'Pedaço de mussarela fresca'),
  ing('parmesao', 'Punhado de parmesão ralado'),
  ing('bacon', 'Tira de bacon'),
  ing('cebola', 'Anel de cebola roxa'),
  ing('tomate', 'Rodela de tomate'),
  ing('azeitona', 'Rodela de azeitona preta'),
  ing('cogumelos', 'Lâmina de cogumelo (corte longitudinal)'),
  ing('milho', 'Grão de milho', 6),
  ing('manjericao', 'Folha de manjericão'),
  ing('rucula', 'Folha de rúcula'),
  sauce('tomate', 'Molho de tomate'),
  sauce('pesto', 'Molho pesto'),
  sauce('branco', 'Molho branco'),
  sauce('picante', 'Molho picante'),
  // Foto fornecida pela pizzaria (vista 3/4, endireitada para vista de cima por scripts/unwarp_dough.py).
  // Fina e integral derivam da mesma foto com tonalidade própria até terem fotos dedicadas.
  ['dough:tradicional', { file: asset('pizza/dough-tradicional.webp'), provided: true, edible: 0.78, tint: 'none', description: 'Disco de massa com borda, sem molho, vista de cima, fundo transparente; a pizza toca as bordas da imagem', size: 1024, transparent: true }],
  ['dough:fina', { file: asset('pizza/dough-tradicional.webp'), provided: true, edible: 0.78, tint: 'fina', description: 'Idem, massa fina (borda baixa). Hoje usa a foto tradicional, mais clara', size: 1024, transparent: true }],
  ['dough:integral', { file: asset('pizza/dough-tradicional.webp'), provided: true, edible: 0.78, tint: 'integral', description: 'Idem, massa integral. Hoje usa a foto tradicional com tom integral', size: 1024, transparent: true }],
  ['crust:catupiry', { file: asset('pizza/crust-catupiry.webp'), provided: false, description: 'Anel de borda recheada com catupiry (apenas o anel), fundo transparente', size: 1024, transparent: true }],
  ['crust:cheddar', { file: asset('pizza/crust-cheddar.webp'), provided: false, description: 'Anel de borda recheada com cheddar (apenas o anel), fundo transparente', size: 1024, transparent: true }],
  ['crust:tradicional', { file: asset('pizza/crust-tradicional.webp'), provided: false, description: 'Opcional: anel de borda tradicional, fundo transparente', size: 1024, transparent: true }],
  ['cheese:base', { file: asset('pizza/cheese-base.webp'), provided: false, description: 'Camada de mussarela ralada espalhada em círculo, fundo transparente', size: 1024, transparent: true }],
  ['scene:table', { file: asset('packaging/table.webp'), provided: false, description: 'Bancada de aço inox com farinha, vista de cima, sem objetos', size: 1600, transparent: false }],
  ['packaging:box', { file: asset('packaging/box-open.webp'), provided: false, description: 'Caixa de pizza aberta, vazia, vista de cima, fundo transparente', size: 1400, transparent: true }],
]) as Record<AssetKey, AssetSpec>;

export const assetFiles = (key: AssetKey): string[] => {
  const spec = ASSETS[key];
  if (!spec?.provided) return [];
  return spec.files?.length ? spec.files : [spec.file];
};

export const providedAssets = () => (Object.keys(ASSETS) as AssetKey[]).filter((k) => ASSETS[k].provided);
export const missingAssets = () => (Object.keys(ASSETS) as AssetKey[]).filter((k) => !ASSETS[k].provided);
/** Ainda há imagens desenhadas por código na pizza (massa/molhos/ingredientes)? */
export const usingPlaceholders = () => missingAssets().some((k) => k.startsWith('sauce:') || k.startsWith('dough:'));
export const spec = (key: AssetKey): AssetSpec | undefined => ASSETS[key];
