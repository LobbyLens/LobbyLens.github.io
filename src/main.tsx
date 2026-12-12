import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { initializeAppearance } from './config/appearance';
import { registerServiceWorker } from './utils/serviceWorker';
import './style.css';
initializeAppearance();
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
registerServiceWorker();
