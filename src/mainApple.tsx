import ReactDOM from 'react-dom/client';
import { AppleOCRPage } from './pages/AppleOCR';
import { initializeAppearance } from './config/appearance';
import { registerServiceWorker } from './utils/serviceWorker';
import './style.css';

initializeAppearance();
ReactDOM.createRoot(document.getElementById('root')!).render(<AppleOCRPage/>);
registerServiceWorker();
