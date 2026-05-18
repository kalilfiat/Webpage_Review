import React from 'react';
import ReactDOM from 'react-dom/client';
import { ANNOTATION_COLORS, getColorOption } from '../../lib/colors';
import type { DrawMode, QaContentMessage, QaPanelCommand, QaPanelState } from '../../lib/types';
import './style.css';

type ConnectionStatus = 'loading' | 'connected' | 'missing';

type Command = Exclude<QaPanelCommand, { type: 'QA_GET_STATE' }>;

function App() {
  const [tabId, setTabId] = React.useState<number | null>(null);
  const [state, setState] = React.useState<QaPanelState | null>(null);
  const [status, setStatus] = React.useState<ConnectionStatus>('loading');

  const loadState = React.useCallback(async () => {
    setStatus('loading');
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      setTabId(null);
      setState(null);
      setStatus('missing');
      return;
    }

    setTabId(tab.id);
    try {
      const res = await browser.tabs.sendMessage(tab.id, {
        source: 'qa-sidepanel',
        type: 'QA_GET_STATE',
      } satisfies QaPanelCommand);
      if (res?.state) {
        setState(res.state);
        setStatus('connected');
      } else {
        setState(null);
        setStatus('missing');
      }
    } catch {
      setState(null);
      setStatus('missing');
    }
  }, []);

  const sendCommand = React.useCallback(
    async (command: Command) => {
      if (tabId == null) return;
      try {
        await browser.tabs.sendMessage(tabId, command);
      } catch {
        await loadState();
      }
    },
    [loadState, tabId],
  );

  React.useEffect(() => {
    void loadState();

    const onMessage = (message: QaContentMessage) => {
      if (message?.source !== 'qa-content' || message.type !== 'QA_STATE_CHANGED') return;
      setState(message.state);
      setStatus('connected');
    };

    const onActivated = () => void loadState();
    const onUpdated = (updatedTabId: number, changeInfo: { status?: string }) => {
      if (updatedTabId === tabId && changeInfo.status === 'complete') void loadState();
    };

    browser.runtime.onMessage.addListener(onMessage);
    browser.tabs.onActivated.addListener(onActivated);
    browser.tabs.onUpdated.addListener(onUpdated);
    return () => {
      browser.runtime.onMessage.removeListener(onMessage);
      browser.tabs.onActivated.removeListener(onActivated);
      browser.tabs.onUpdated.removeListener(onUpdated);
    };
  }, [loadState, tabId]);

  const setMode = (mode: DrawMode) =>
    sendCommand({ source: 'qa-sidepanel', type: 'QA_SET_MODE', mode });

  const setActiveColor = (color: string) =>
    sendCommand({ source: 'qa-sidepanel', type: 'QA_SET_ACTIVE_COLOR', color });

  const setKeepCreating = (keepCreating: boolean) =>
    sendCommand({ source: 'qa-sidepanel', type: 'QA_SET_KEEP_CREATING', keepCreating });

  const setAnnotationsVisible = (visible: boolean) =>
    sendCommand({ source: 'qa-sidepanel', type: 'QA_SET_ANNOTATIONS_VISIBLE', visible });

  const setCompleted = (id: string, completed: boolean) =>
    sendCommand({ source: 'qa-sidepanel', type: 'QA_TOGGLE_COMPLETED', id, completed });

  const deleteAnnotation = (id: string) =>
    sendCommand({ source: 'qa-sidepanel', type: 'QA_DELETE', id });

  const selected = state?.selected ?? null;

  return (
    <main className="panel">
      <header className="panel__header">
        <div>
          <p className="eyebrow">Webpage Review QA</p>
          <h1>Anotaciones</h1>
        </div>
        <div className="header-actions">
          {state && (
            <button
              className="ghost"
              type="button"
              onClick={() => void setAnnotationsVisible(!state.annotationsVisible)}
            >
              {state.annotationsVisible ? 'Ocultar' : 'Ver'}
            </button>
          )}
          <button className="ghost" type="button" onClick={() => void loadState()}>
            Refrescar
          </button>
        </div>
      </header>

      {status !== 'connected' || !state ? (
        <section className="empty">
          <h2>No detecto la página</h2>
          <p>
            Abrí un sitio normal con <code>https://</code> y recargá la extensión. No funciona en
            <code> chrome://</code>, <code>brave://</code>, tiendas de extensiones ni algunos visores internos.
          </p>
        </section>
      ) : (
        <>
          <section className="card">
            <p className="label">Modo</p>
            <div className="mode-grid">
              <ModeButton active={state.mode === 'idle'} onClick={() => void setMode('idle')}>
                Ver / mover
              </ModeButton>
              <ModeButton active={state.mode === 'pin'} onClick={() => void setMode('pin')}>
                Crear pin
              </ModeButton>
              <ModeButton active={state.mode === 'region'} onClick={() => void setMode('region')}>
                Marcar área
              </ModeButton>
            </div>
            <div className="quick-controls">
              <label className="check">
                <input
                  type="checkbox"
                  checked={state.keepCreating}
                  onChange={(event) => void setKeepCreating(event.target.checked)}
                />
                Seguir creando después de colocar
              </label>
              <div>
                <p className="mini-label">Color</p>
                <div className="colors colors--compact">
                  {ANNOTATION_COLORS.map((color) => (
                    <button
                      key={color.id}
                      type="button"
                      className={`color ${state.activeColor === color.id ? 'color--active' : ''}`}
                      style={{ background: color.stroke }}
                      title={color.id}
                      onClick={() => void setActiveColor(color.id)}
                    />
                  ))}
                </div>
              </div>
              <textarea
                className="note-input"
                value={selected?.text ?? ''}
                disabled={!selected}
                placeholder={selected ? 'Escribí tu nota...' : 'Seleccioná una anotación para escribir una nota...'}
                onChange={(event) => {
                  if (!selected) return;
                  void sendCommand({
                    source: 'qa-sidepanel',
                    type: 'QA_UPDATE_TEXT',
                    id: selected.id,
                    text: event.target.value,
                  });
                }}
              />
            </div>
            <p className="help">
              Los clics de creación ocurren en la página. En modo “Ver” podés seleccionar, mover y redimensionar.
            </p>
          </section>

          <section className="card">
            <div className="row">
              <p className="label">URL actual</p>
              <span className="count">{state.annotations.length}</span>
            </div>
            <p className="url" title={state.urlKey}>
              {state.urlKey}
            </p>
          </section>

          <section className="card grow">
            <p className="label">Notas</p>
            {state.annotations.length === 0 ? (
              <p className="muted">Todavía no hay anotaciones para esta URL.</p>
            ) : (
              <div className="list">
                {state.annotations.map((annotation, index) => {
                  const color = getColorOption(annotation.color);
                  const active = annotation.id === state.selectedId;
                  return (
                    <div
                      key={annotation.id}
                      className={`annotation ${active ? 'annotation--active' : ''} ${
                        annotation.completed ? 'annotation--done' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={!!annotation.completed}
                        title="Marcar completado"
                        onChange={(event) => void setCompleted(annotation.id, event.target.checked)}
                      />
                      <button
                        type="button"
                        className="annotation__main"
                        onClick={() =>
                          void sendCommand({
                            source: 'qa-sidepanel',
                            type: 'QA_SELECT',
                            id: annotation.id,
                          })
                        }
                      >
                        <span className="dot" style={{ background: color.stroke }} />
                        <span>
                          <strong>
                            {annotation.type === 'pin' ? 'Pin' : 'Área'} #{index + 1}
                          </strong>
                          <small>{annotation.text.trim() || 'Sin texto'}</small>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="annotation__delete"
                        title="Borrar anotación"
                        onClick={() => void deleteAnnotation(annotation.id)}
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button type="button" className={`mode ${active ? 'mode--active' : ''}`} onClick={onClick}>
      {children}
    </button>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
