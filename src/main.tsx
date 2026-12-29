import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/gabarito';
import '@fontsource-variable/atkinson-hyperlegible-next';
import './styles/tokens.css';
import './styles/app.css';
import './styles/stage.css';
import { App } from './App';
import { isDark } from './device';
import { registerPwa } from './pwa/register';
import { loadSettings } from './storage/settings';
import { store } from './store';

// Vor dem ersten Bild setzen, damit im Dunkeln nichts hell aufblitzt.
document.documentElement.dataset.theme = isDark(loadSettings().theme) ? 'dark' : 'light';
registerPwa();
void store.init();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
