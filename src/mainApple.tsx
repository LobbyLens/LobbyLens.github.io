import ReactDOM from 'react-dom/client';
import { AppleOCRPage } from './pages/AppleOCR';
import { registerServiceWorker } from './utils/serviceWorker';
import './style.css';

ReactDOM.createRoot(document.getElementById('root')!).render(<AppleOCRPage/>);
registerServiceWorker();
