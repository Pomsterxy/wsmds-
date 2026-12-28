import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/gabarito';
import '@fontsource-variable/atkinson-hyperlegible-next';
import './styles/tokens.css';
import './styles/app.css';
import './styles/stage.css';
import { App } from './App';
import { registerPwa } from './pwa/register';
import { store } from './store';

registerPwa();
void store.init();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
