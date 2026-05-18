import cssText from './style.css?inline';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

export default defineContentScript({
  matches: ['<all_urls>'],
  async main(ctx) {
    const host = document.createElement('qa-webpage-review');
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      :host {
        all: initial !important;
        position: absolute !important;
        top: 0 !important;
        left: 0 !important;
        overflow: visible !important;
        pointer-events: none !important;
        z-index: 2147483647 !important;
      }
      ${cssText}
    `;

    const container = document.createElement('div');
    Object.assign(container.style, {
      position: 'absolute',
      top: '0',
      left: '0',
      width: '100%',
      height: '100%',
      overflow: 'visible',
      pointerEvents: 'none',
    });

    shadow.append(style, container);
    (document.body ?? document.documentElement).append(host);

    const syncHostSize = () => {
      const { scrollWidth, scrollHeight } = document.documentElement;
      host.style.setProperty('width', `${Math.max(scrollWidth, window.innerWidth)}px`, 'important');
      host.style.setProperty('height', `${Math.max(scrollHeight, window.innerHeight)}px`, 'important');
    };
    syncHostSize();
    window.addEventListener('resize', syncHostSize);
    const intervalId = ctx.setInterval(syncHostSize, 1000);

    const root = createRoot(container);
    root.render(
      <React.StrictMode>
        <App ctx={ctx} onHostActiveChange={() => undefined} />
      </React.StrictMode>,
    );

    ctx.onInvalidated(() => {
      window.removeEventListener('resize', syncHostSize);
      clearInterval(intervalId);
      root.unmount();
      host.remove();
    });
  },
});
