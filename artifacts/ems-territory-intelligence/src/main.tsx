import { startWorkspace, workspaceRole } from './services/privateSession';
import '@fontsource-variable/manrope';
import { lazy, Suspense } from 'react';
import {createRoot} from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App.tsx';
import './index.css';
import './components/NationalAgencyImportPanel.css';
import './components/PublicRetainedProviderFactsPanel.css';
import {startPwaLifecycle} from './pwa/lifecycle';
import OpeningSplash from './components/OpeningSplash';

// Google Maps Platform Quota Defense & Global Error Listeners
// Source: Google Maps Platform Code Assist
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origError = console.error;
console.error = (...args: unknown[]) => {
  const msg = args.map((a) => String(a)).join(' ');
  if (
    msg.includes('WebSocket') ||
    msg.includes('failed to connect to websocket') ||
    msg.includes('WebChannelConnection')
  ) {
    return;
  }
  origError.apply(console, args);
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

const origWarn = console.warn;
console.warn = (...args: unknown[]) => {
  const msg = args.map((a) => String(a)).join(' ');
  if (
    msg.includes("RPC 'Listen' stream") ||
    msg.includes('WebChannelConnection') ||
    msg.includes('transport errored')
  ) {
    return;
  }
  origWarn.apply(console, args);
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false
    }
  }
});

startPwaLifecycle(import.meta.env.PROD, import.meta.env.BASE_URL);

const ProviderRecord = lazy(() => import('./components/profile/ProviderRecord'));
const profileReference = new URLSearchParams(window.location.search).get('profile');

const container = document.getElementById('root')!;
const root = createRoot(container);
void startWorkspace(container, () => { root.unmount(); queryClient.clear(); }).then(ready => {
  if (ready) root.render(
  <QueryClientProvider client={queryClient}>
    <OpeningSplash>
    {profileReference === null ? <App /> : (
      <Suspense fallback={<p role="status" className="p-5">Loading provider profile…</p>}>
        <ProviderRecord reference={profileReference} isGuest={!workspaceRole()} />
      </Suspense>
    )}
    </OpeningSplash>
  </QueryClientProvider>
);
});
