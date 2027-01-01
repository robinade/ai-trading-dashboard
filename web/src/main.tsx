import { createRoot } from 'react-dom/client';
import '@fontsource/ibm-plex-sans-kr/400.css';
import '@fontsource/ibm-plex-sans-kr/500.css';
import '@fontsource/ibm-plex-sans-kr/700.css';
import '@fontsource/orbit/400.css';
import './styles.css';
import { App } from './App';
import { startAutoRefresh } from './lib/data';

startAutoRefresh();
createRoot(document.getElementById('root')!).render(<App />);
