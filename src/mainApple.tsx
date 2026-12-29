import ReactDOM from 'react-dom/client';
import App from './App';
import { AppleOCRPage } from './pages/AppleOCR';
import { retireServiceWorker } from './utils/retireServiceWorker';
import './style.css';

ReactDOM.createRoot(document.getElementById('root')!).render(<App renderAppleRoute={onCancel => <AppleOCRPage onCancel={onCancel}/>}/>);
void retireServiceWorker();
