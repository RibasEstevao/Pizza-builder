import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/anton/latin-400.css';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-600.css';
import '@fontsource/dm-sans/latin-700.css';
import '@fontsource/dm-mono/latin-400.css';
import '@fontsource/dm-mono/latin-500.css';
import './styles/global.css';
import App from './App';
import { preloadAssets } from './engine/assets/assetRegistry';
import { providedAssets } from './engine/assets/manifest';

// As fotos dos ingredientes (~15 KB cada) carregam antes da primeira pintura,
// para a pizza e as miniaturas já aparecerem com as imagens reais. Nunca espera mais de 2,5 s.
const ready = Promise.race([preloadAssets(providedAssets()), new Promise((r) => setTimeout(r, 2500))]);

void ready.then(() => {
  document.getElementById('boot')?.remove();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
