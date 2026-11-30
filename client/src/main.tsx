import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { setLanguage } from './i18n';
import { initConnection } from './services/connection';
import { unlockAudio } from './services/sound';
import './styles/index.css';

setLanguage('hu');
initConnection();
// Mobilon az első érintés engedélyezi a hangot.
window.addEventListener('pointerdown', unlockAudio, { once: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
