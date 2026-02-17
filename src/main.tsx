import React from 'react';
import ReactDOM from 'react-dom/client';

function showFatalError(message: string, stack?: string) {
  const rootEl = document.getElementById('root');
  if (rootEl) {
    const escapedMessage = message.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const escapedStack = stack ? stack.replace(/</g, '&lt;').replace(/>/g, '&gt;') : '';
    rootEl.innerHTML = `
      <div style="padding: 24px; max-width: 600px; margin: 40px auto; font-family: sans-serif;">
        <h1 style="color: #d32f2f;">Ошибка загрузки</h1>
        <pre style="background: #f5f5f5; padding: 16px; border-radius: 8px; overflow: auto; font-size: 14px;">${escapedMessage}</pre>
        ${escapedStack ? `<pre style="background: #eee; padding: 12px; font-size: 12px; overflow: auto;">${escapedStack}</pre>` : ''}
        <button type="button" style="margin-top: 16px; padding: 10px 20px; font-size: 16px; cursor: pointer;" onclick="location.reload()">Обновить</button>
      </div>
    `;
  }
}

const rootEl = document.getElementById('root');
if (!rootEl) {
  document.body.innerHTML = '<p>Элемент #root не найден.</p>';
} else {
  (async () => {
    try {
      const { mountApp } = await import('./AppBootstrap');
      mountApp(rootEl);
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      showFatalError(err.message, err.stack);
      console.error(err);
    }
  })();
}
