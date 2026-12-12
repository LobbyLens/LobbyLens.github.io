import ReactDOM from 'react-dom/client';
import App from './App';
import { AppleOCRPage } from './pages/AppleOCR';
import { registerServiceWorker } from './utils/serviceWorker';
import './style.css';

ReactDOM.createRoot(document.getElementById('root')!).render(<App renderAppleRoute={onCancel => <AppleOCRPage onCancel={onCancel}/>}/>);
registerServiceWorker();
