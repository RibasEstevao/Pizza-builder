import { assetFiles, type AssetKey } from './manifest';

/**
 * Carrega as fotografias marcadas como fornecidas no manifesto (cache por arquivo).
 * Falhas são registradas e o motor volta ao placeholder procedural.
 */
type Listener = () => void;

const images = new Map<string, HTMLImageElement>();
const failed = new Set<string>();
const pending = new Map<string, Promise<HTMLImageElement | null>>();
const listeners = new Set<Listener>();
let notifyTimer = 0;

export function onAssetsChanged(fn: Listener) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Agrupa várias imagens que terminam juntas numa única notificação. */
function notify() {
  window.clearTimeout(notifyTimer);
  notifyTimer = window.setTimeout(() => listeners.forEach((l) => l()), 60);
}

function loadFile(path: string, silent = false): Promise<HTMLImageElement | null> {
  const ready = images.get(path);
  if (ready) return Promise.resolve(ready);
  if (failed.has(path)) return Promise.resolve(null);
  const inflight = pending.get(path);
  if (inflight) return inflight;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      images.set(path, img);
      pending.delete(path);
      if (!silent) notify();
      resolve(img);
    };
    img.onerror = () => {
      failed.add(path);
      pending.delete(path);
      console.warn(`[assets] Não foi possível carregar ${path}; usando placeholder procedural.`);
      resolve(null);
    };
    img.src = path;
  });
  pending.set(path, p);
  return p;
}

/**
 * Foto de um ativo (variação `variant`, com módulo pelo total de fotos).
 * Se a variação ainda não carregou, devolve outra variação já pronta, ou null.
 */
export function getAsset(key: AssetKey, variant = 0): HTMLImageElement | null {
  const files = assetFiles(key);
  if (!files.length) return null;
  const path = files[variant % files.length];
  const img = images.get(path);
  if (img) return img;
  void loadFile(path);
  for (const f of files) {
    const alt = images.get(f);
    if (alt) return alt;
  }
  return null;
}

/** true quando a variação exata está carregada (o compositor só faz cache nesse caso). */
export function hasExactAsset(key: AssetKey, variant = 0): boolean {
  const files = assetFiles(key);
  return !files.length || images.has(files[variant % files.length]) || failed.has(files[variant % files.length]);
}

/** Pré-carrega ativos. `firstOnly` carrega só a primeira variação (miniaturas). */
export function preloadAssets(keys: AssetKey[], firstOnly = false): Promise<void> {
  const paths = keys.flatMap((k) => (firstOnly ? assetFiles(k).slice(0, 1) : assetFiles(k)));
  return Promise.all(paths.map((p) => loadFile(p, true))).then(() => undefined);
}
