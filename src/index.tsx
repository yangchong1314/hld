import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { sendDebugLog } from './lib/debug_log';
import IndicatorApp from './IndicatorApp';

sendDebugLog('bootstrap', 'index.tsx start', {
  href: window.location.href,
  rootExists: !!document.getElementById('root'),
  mode: 'indicator',
});

const rootEl = document.getElementById('root');
if (!rootEl) {
  sendDebugLog('bootstrap', 'FATAL: #root not found');
} else {
  sendDebugLog('bootstrap', 'render IndicatorApp');
  ReactDOM.createRoot(rootEl).render(<IndicatorApp />);
}
