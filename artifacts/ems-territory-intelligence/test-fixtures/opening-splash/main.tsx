import React from 'react';
import { createRoot } from 'react-dom/client';
import OpeningSplash from '../../src/components/OpeningSplash';
import { splashSessionKey } from '../../src/services/openingSplashPolicy';

// Only the component under test is mounted: no app, auth, maps, or customer APIs.
const params = new URLSearchParams(location.search);
if (params.has('fresh')) sessionStorage.removeItem(splashSessionKey);
document.documentElement.style.overflow = 'clip';
const events: string[] = [];
Object.assign(window, { introTest: { events, splashSessionKey, ready: false } });

const nativePlay = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function () {
  events.push('play');
  if (params.get('media') === 'blocked') {
    return Promise.reject(new DOMException('Test autoplay denial', 'NotAllowedError'));
  }
  if (params.get('media') !== 'real') return new Promise<void>(() => {});
  return nativePlay.call(this);
};
for (const name of ['playing', 'ended', 'error']) {
  document.addEventListener(name, () => events.push(name), true);
}
function Ready() {
  React.useEffect(() => {
    Object.assign((window as Window & { introTest: object }).introTest, { ready: true });
  }, []);
  return <OpeningSplash><main><h1>Isolated workspace</h1><button>Workspace action</button></main></OpeningSplash>;
}
createRoot(document.getElementById('root')!).render(<Ready />);
