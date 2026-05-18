import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { saveAnnotationsForUrl, loadAnnotationsForUrl } from '../../lib/annotationStorage';
import { getColorOption, DEFAULT_COLOR_ID } from '../../lib/colors';
import {
  anchorPinPercentToClientLeftTop,
  anchorRegionPercentToClientRect,
  clientPointToDocPercent,
  clientPointToAnchorPercent,
  getScrollAnchorBySelector,
  getScrollAnchorFromPoint,
  normalizeRect,
  pinCenterPercentToDocLeftTop,
  regionPercentToDocRect,
} from '../../lib/coords';
import { getUrlKey } from '../../lib/urlKey';
import type {
  Annotation,
  DraftRegion,
  DrawMode,
  QaPanelCommand,
  QaPanelState,
  RegionAnnotation,
} from '../../lib/types';

function newId(): string {
  return crypto.randomUUID();
}

const PIN_SIZE = 28;
const MIN_REGION_PCT = 0.35;

type ResizeHandle = 'nw' | 'n' | 'ne' | 'w' | 'e' | 'sw' | 's' | 'se';

type DragState =
  | {
      kind: 'region-move';
      id: string;
      startXPct: number;
      startYPct: number;
      startPtrX: number;
      startPtrY: number;
      pointerId: number;
    }
  | {
      kind: 'region-resize';
      id: string;
      handle: ResizeHandle;
      orig: { x: number; y: number; width: number; height: number };
      pointerId: number;
    }
  | {
      kind: 'pin-move';
      id: string;
      startXPct: number;
      startYPct: number;
      startPtrX: number;
      startPtrY: number;
      pointerId: number;
    };

function resizeRegionByHandle(
  orig: { x: number; y: number; width: number; height: number },
  handle: ResizeHandle,
  ptrX: number,
  ptrY: number,
): { x: number; y: number; width: number; height: number } {
  const { x, y, width, height } = orig;
  const r = x + width;
  const b = y + height;
  switch (handle) {
    case 'nw':
      return clampSize(normalizeRect(ptrX, ptrY, r, b));
    case 'n':
      return clampSize(normalizeRect(x, ptrY, r, b));
    case 'ne':
      return clampSize(normalizeRect(x, ptrY, ptrX, b));
    case 'w':
      return clampSize(normalizeRect(ptrX, y, r, b));
    case 'e':
      return clampSize(normalizeRect(x, y, ptrX, b));
    case 'sw':
      return clampSize(normalizeRect(ptrX, y, r, ptrY));
    case 's':
      return clampSize(normalizeRect(x, y, r, ptrY));
    case 'se':
      return clampSize(normalizeRect(x, y, ptrX, ptrY));
    default:
      return orig;
  }
}

function clampSize(rect: { x: number; y: number; width: number; height: number }) {
  const w = Math.max(rect.width, MIN_REGION_PCT);
  const h = Math.max(rect.height, MIN_REGION_PCT);
  return { ...rect, width: w, height: h };
}

export function App({
  ctx,
  onHostActiveChange,
}: {
  ctx: ContentScriptContext;
  onHostActiveChange: (active: boolean) => void;
}) {
  const [urlKey, setUrlKey] = useState(() => getUrlKey());
  const urlKeyRef = useRef(urlKey);
  urlKeyRef.current = urlKey;

  const [mode, setMode] = useState<DrawMode>('idle');
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const [activeColor, setActiveColor] = useState(DEFAULT_COLOR_ID);
  const activeColorRef = useRef(activeColor);
  activeColorRef.current = activeColor;

  const [keepCreating, setKeepCreating] = useState(false);
  const keepCreatingRef = useRef(keepCreating);
  keepCreatingRef.current = keepCreating;

  const [annotationsVisible, setAnnotationsVisible] = useState(true);
  const annotationsVisibleRef = useRef(annotationsVisible);
  annotationsVisibleRef.current = annotationsVisible;

  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const annotationsRef = useRef(annotations);
  annotationsRef.current = annotations;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;

  const [draftRegion, setDraftRegion] = useState<DraftRegion | null>(null);
  const draftRegionRef = useRef<DraftRegion | null>(null);
  const [layoutTick, setLayoutTick] = useState(0);

  const dragRef = useRef<DragState | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const schedulePersist = useCallback(
    (list: Annotation[]) => {
      if (saveTimerRef.current != null) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = ctx.setTimeout(() => {
        void saveAnnotationsForUrl(urlKeyRef.current, list);
        saveTimerRef.current = null;
      }, 300);
    },
    [ctx],
  );

  const patchAnnotations = useCallback(
    (fn: (prev: Annotation[]) => Annotation[]) => {
      setAnnotations((prev) => {
        const next = fn(prev);
        annotationsRef.current = next;
        schedulePersist(next);
        return next;
      });
    },
    [schedulePersist],
  );

  const pointerToAnnotationPercent = (event: { clientX: number; clientY: number }, annotation: Annotation) => {
    if (annotation.coordinateSpace === 'scroll-container') {
      const anchor = getScrollAnchorBySelector(annotation.scrollContainerSelector);
      if (anchor) return clientPointToAnchorPercent(event.clientX, event.clientY, anchor);
    }
    return clientPointToDocPercent(event.clientX, event.clientY);
  };

  useEffect(() => {
    void loadAnnotationsForUrl(urlKey).then((data) => {
      setAnnotations(data);
      annotationsRef.current = data;
    });
  }, [urlKey]);

  useEffect(() => {
    const bump = () => setLayoutTick((n) => n + 1);
    window.addEventListener('scroll', bump, true);
    window.addEventListener('resize', bump);
    return () => {
      window.removeEventListener('scroll', bump, true);
      window.removeEventListener('resize', bump);
    };
  }, []);

  useEffect(() => {
    const onLocation = () => {
      setUrlKey(getUrlKey());
      setMode('idle');
      setSelectedId(null);
      setDraftRegion(null);
    };
    ctx.addEventListener(window, 'wxt:locationchange', onLocation);
  }, [ctx]);

  useEffect(() => {
    onHostActiveChange(mode !== 'idle');
    return () => onHostActiveChange(false);
  }, [mode, onHostActiveChange]);

  useEffect(() => {
    const stopPageEvent = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    };

    if (mode === 'pin') {
      const onPointerDown = (event: PointerEvent) => {
        if (event.button !== 0) return;
        stopPageEvent(event);
        const anchor = getScrollAnchorFromPoint(event.target);
        const { x, y } = anchor
          ? clientPointToAnchorPercent(event.clientX, event.clientY, anchor.element)
          : clientPointToDocPercent(event.clientX, event.clientY);
        const id = newId();
        const ann: Annotation = {
          id,
          type: 'pin',
          urlKey: urlKeyRef.current,
          x,
          y,
          text: '',
          color: activeColorRef.current,
          createdAt: new Date().toISOString(),
          coordinateSpace: anchor ? 'scroll-container' : 'document',
          scrollContainerSelector: anchor?.selector,
        };
        patchAnnotations((prev) => [...prev, ann]);
        setSelectedId(id);
        if (!keepCreatingRef.current) setMode('idle');
      };

      window.addEventListener('pointerdown', onPointerDown, { capture: true });
      return () => window.removeEventListener('pointerdown', onPointerDown, { capture: true });
    }

    if (mode === 'region') {
      const onPointerDown = (event: PointerEvent) => {
        if (event.button !== 0) return;
        stopPageEvent(event);
        const anchor = getScrollAnchorFromPoint(event.target);
        const { x, y } = anchor
          ? clientPointToAnchorPercent(event.clientX, event.clientY, anchor.element)
          : clientPointToDocPercent(event.clientX, event.clientY);
        const draft: DraftRegion = {
          startX: x,
          startY: y,
          currentX: x,
          currentY: y,
          coordinateSpace: anchor ? 'scroll-container' : 'document',
          scrollContainerSelector: anchor?.selector,
        };
        draftRegionRef.current = draft;
        setDraftRegion(draft);
      };

      const onPointerMove = (event: PointerEvent) => {
        const draft = draftRegionRef.current;
        if (!draft) return;
        stopPageEvent(event);
        const anchor =
          draft.coordinateSpace === 'scroll-container'
            ? getScrollAnchorBySelector(draft.scrollContainerSelector)
            : null;
        const { x, y } = anchor
          ? clientPointToAnchorPercent(event.clientX, event.clientY, anchor)
          : clientPointToDocPercent(event.clientX, event.clientY);
        const next = { ...draft, currentX: x, currentY: y };
        draftRegionRef.current = next;
        setDraftRegion(next);
      };

      const onPointerUp = (event: PointerEvent) => {
        const draft = draftRegionRef.current;
        if (!draft) return;
        stopPageEvent(event);
        draftRegionRef.current = null;
        setDraftRegion(null);
        const norm = normalizeRect(draft.startX, draft.startY, draft.currentX, draft.currentY);
        if (norm.width < MIN_REGION_PCT || norm.height < MIN_REGION_PCT) {
          if (!keepCreatingRef.current) setMode('idle');
          return;
        }

        const id = newId();
        const ann: RegionAnnotation = {
          id,
          type: 'region',
          urlKey: urlKeyRef.current,
          x: norm.x,
          y: norm.y,
          width: norm.width,
          height: norm.height,
          text: '',
          color: activeColorRef.current,
          createdAt: new Date().toISOString(),
          coordinateSpace: draft.coordinateSpace,
          scrollContainerSelector: draft.scrollContainerSelector,
        };
        patchAnnotations((prev) => [...prev, ann]);
        setSelectedId(id);
        if (!keepCreatingRef.current) setMode('idle');
      };

      window.addEventListener('pointerdown', onPointerDown, { capture: true });
      window.addEventListener('pointermove', onPointerMove, { capture: true });
      window.addEventListener('pointerup', onPointerUp, { capture: true });
      window.addEventListener('pointercancel', onPointerUp, { capture: true });
      return () => {
        window.removeEventListener('pointerdown', onPointerDown, { capture: true });
        window.removeEventListener('pointermove', onPointerMove, { capture: true });
        window.removeEventListener('pointerup', onPointerUp, { capture: true });
        window.removeEventListener('pointercancel', onPointerUp, { capture: true });
      };
    }

    draftRegionRef.current = null;
    setDraftRegion(null);
    return undefined;
  }, [mode, patchAnnotations]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      setAnnotations((prev) => {
        const i = prev.findIndex((a) => a.id === d.id);
        if (i === -1) return prev;
        const cur = prev[i];
        const next = [...prev];
        if (d.kind === 'pin-move' && cur.type === 'pin') {
          const ptr = pointerToAnnotationPercent(e, cur);
          const dx = ptr.x - d.startPtrX;
          const dy = ptr.y - d.startPtrY;
          next[i] = { ...cur, x: d.startXPct + dx, y: d.startYPct + dy };
          annotationsRef.current = next;
          return next;
        }
        if (d.kind === 'region-move' && cur.type === 'region') {
          const ptr = pointerToAnnotationPercent(e, cur);
          const dx = ptr.x - d.startPtrX;
          const dy = ptr.y - d.startPtrY;
          next[i] = { ...cur, x: d.startXPct + dx, y: d.startYPct + dy };
          annotationsRef.current = next;
          return next;
        }
        if (d.kind === 'region-resize' && cur.type === 'region') {
          const ptr = pointerToAnnotationPercent(e, cur);
          const geom = resizeRegionByHandle(d.orig, d.handle, ptr.x, ptr.y);
          next[i] = { ...cur, ...geom };
          annotationsRef.current = next;
          return next;
        }
        return prev;
      });
    };

    const endDrag = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      schedulePersist(annotationsRef.current);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
  }, [schedulePersist]);

  const getPanelState = useCallback((): QaPanelState => {
    const currentSelectedId = selectedIdRef.current;
    const currentAnnotations = annotationsRef.current;
    return {
      urlKey: urlKeyRef.current,
      mode: modeRef.current,
      activeColor: activeColorRef.current,
      keepCreating: keepCreatingRef.current,
      annotationsVisible: annotationsVisibleRef.current,
      annotations: currentAnnotations,
      selectedId: currentSelectedId,
      selected: currentAnnotations.find((a) => a.id === currentSelectedId) ?? null,
    };
  }, []);

  useEffect(() => {
    const listener = (message: QaPanelCommand) => {
      if (message?.source !== 'qa-sidepanel') return undefined;

      if (message.type === 'QA_GET_STATE') {
        return Promise.resolve({ ok: true, state: getPanelState() });
      }

      if (message.type === 'QA_SET_MODE') {
        setMode(message.mode);
        setDraftRegion(null);
        return Promise.resolve({ ok: true });
      }

      if (message.type === 'QA_SET_ACTIVE_COLOR') {
        setActiveColor(message.color);
        if (selectedIdRef.current) {
          const selectedId = selectedIdRef.current;
          patchAnnotations((prev) =>
            prev.map((a) => (a.id === selectedId ? { ...a, color: message.color } : a)),
          );
        }
        return Promise.resolve({ ok: true });
      }

      if (message.type === 'QA_SET_KEEP_CREATING') {
        setKeepCreating(message.keepCreating);
        return Promise.resolve({ ok: true });
      }

      if (message.type === 'QA_SET_ANNOTATIONS_VISIBLE') {
        setAnnotationsVisible(message.visible);
        return Promise.resolve({ ok: true });
      }

      if (message.type === 'QA_SELECT') {
        setSelectedId(message.id);
        const selected = annotationsRef.current.find((a) => a.id === message.id);
        if (selected) setActiveColor(selected.color);
        return Promise.resolve({ ok: true });
      }

      if (message.type === 'QA_UPDATE_TEXT') {
        patchAnnotations((prev) =>
          prev.map((a) => (a.id === message.id ? { ...a, text: message.text } : a)),
        );
        return Promise.resolve({ ok: true });
      }

      if (message.type === 'QA_UPDATE_COLOR') {
        setActiveColor(message.color);
        patchAnnotations((prev) =>
          prev.map((a) => (a.id === message.id ? { ...a, color: message.color } : a)),
        );
        return Promise.resolve({ ok: true });
      }

      if (message.type === 'QA_TOGGLE_COMPLETED') {
        patchAnnotations((prev) =>
          prev.map((a) => (a.id === message.id ? { ...a, completed: message.completed } : a)),
        );
        return Promise.resolve({ ok: true });
      }

      if (message.type === 'QA_DELETE') {
        setSelectedId((current) => (current === message.id ? null : current));
        patchAnnotations((prev) => prev.filter((a) => a.id !== message.id));
        return Promise.resolve({ ok: true });
      }

      return undefined;
    };

    browser.runtime.onMessage.addListener(listener);
    return () => browser.runtime.onMessage.removeListener(listener);
  }, [getPanelState, patchAnnotations]);

  useEffect(() => {
    void browser.runtime
      .sendMessage({
        source: 'qa-content',
        type: 'QA_STATE_CHANGED',
        state: getPanelState(),
      })
      .catch(() => undefined);
  }, [activeColor, annotations, annotationsVisible, getPanelState, keepCreating, mode, selectedId, urlKey]);

  const beginPinDrag = (e: React.PointerEvent, id: string) => {
    if (mode !== 'idle') return;
    e.stopPropagation();
    e.preventDefault();
    const a = annotations.find((x) => x.id === id);
    if (!a || a.type !== 'pin') return;
    const ptr = pointerToAnnotationPercent(e, a);
    dragRef.current = {
      kind: 'pin-move',
      id,
      startXPct: a.x,
      startYPct: a.y,
      startPtrX: ptr.x,
      startPtrY: ptr.y,
      pointerId: e.pointerId,
    };
  };

  const beginRegionBodyDrag = (e: React.PointerEvent, id: string) => {
    if (mode !== 'idle') return;
    e.stopPropagation();
    e.preventDefault();
    const a = annotations.find((x) => x.id === id);
    if (!a || a.type !== 'region') return;
    const ptr = pointerToAnnotationPercent(e, a);
    dragRef.current = {
      kind: 'region-move',
      id,
      startXPct: a.x,
      startYPct: a.y,
      startPtrX: ptr.x,
      startPtrY: ptr.y,
      pointerId: e.pointerId,
    };
  };

  const beginRegionResize = (e: React.PointerEvent, id: string, handle: ResizeHandle) => {
    if (mode !== 'idle') return;
    e.stopPropagation();
    e.preventDefault();
    const a = annotations.find((x) => x.id === id);
    if (!a || a.type !== 'region') return;
    dragRef.current = {
      kind: 'region-resize',
      id,
      handle,
      orig: { x: a.x, y: a.y, width: a.width, height: a.height },
      pointerId: e.pointerId,
    };
  };

  const getPinPosition = (a: Annotation & { type: 'pin' }) => {
    if (a.coordinateSpace === 'scroll-container') {
      const anchor = getScrollAnchorBySelector(a.scrollContainerSelector);
      if (anchor) {
        const pos = anchorPinPercentToClientLeftTop(a.x, a.y, anchor);
        return { left: pos.left + window.scrollX, top: pos.top + window.scrollY };
      }
    }
    return pinCenterPercentToDocLeftTop(a.x, a.y);
  };

  const getRegionRect = (a: Annotation & { type: 'region' }) => {
    if (a.coordinateSpace === 'scroll-container') {
      const anchor = getScrollAnchorBySelector(a.scrollContainerSelector);
      if (anchor) {
        const rect = anchorRegionPercentToClientRect(a.x, a.y, a.width, a.height, anchor);
        return { ...rect, left: rect.left + window.scrollX, top: rect.top + window.scrollY };
      }
    }
    return regionPercentToDocRect(a.x, a.y, a.width, a.height);
  };

  const draftNorm = draftRegion
    ? normalizeRect(draftRegion.startX, draftRegion.startY, draftRegion.currentX, draftRegion.currentY)
    : null;
  const draftRectPx = draftNorm
    ? draftRegion?.coordinateSpace === 'scroll-container'
      ? (() => {
          const anchor = getScrollAnchorBySelector(draftRegion.scrollContainerSelector);
          if (!anchor) return regionPercentToDocRect(draftNorm.x, draftNorm.y, draftNorm.width, draftNorm.height);
          const rect = anchorRegionPercentToClientRect(
            draftNorm.x,
            draftNorm.y,
            draftNorm.width,
            draftNorm.height,
            anchor,
          );
          return { ...rect, left: rect.left + window.scrollX, top: rect.top + window.scrollY };
        })()
      : regionPercentToDocRect(draftNorm.x, draftNorm.y, draftNorm.width, draftNorm.height)
    : null;

  void layoutTick;

  return (
    <div className="pointer-events-none absolute left-0 top-0 h-0 w-0 overflow-visible text-slate-900">
      <div className="pointer-events-none absolute left-0 top-0 z-0 h-0 w-0 overflow-visible">
        {annotationsVisible && annotations.map((a) => {
          const colors = getColorOption(a.color);
          if (a.type === 'pin') {
            const { left, top } = getPinPosition(a);
            const active = a.id === selectedId;
            return (
              <React.Fragment key={a.id}>
                <button
                  type="button"
                  style={{
                    position: 'absolute',
                    left: left - PIN_SIZE / 2,
                    top: top - PIN_SIZE / 2,
                    width: PIN_SIZE,
                    height: PIN_SIZE,
                    borderColor: colors.stroke,
                    background: colors.fill,
                  }}
                  className={`pointer-events-auto flex items-center justify-center rounded-full border-2 shadow-md ring-2 transition ${
                    active ? 'ring-sky-600 ring-offset-2' : 'ring-transparent ring-offset-0'
                  }`}
                  aria-label={a.text.trim() ? a.text.slice(0, 80) : 'Pin sin texto'}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(a.id);
                  }}
                  onPointerDown={(e) => beginPinDrag(e, a.id)}
                >
                  <span className="text-xs font-bold text-slate-800">📌</span>
                </button>
                {active && (
                  <button
                    type="button"
                    className="pointer-events-auto absolute flex h-5 w-5 items-center justify-center rounded-full border border-rose-200 bg-white text-xs font-bold leading-none text-rose-600 shadow-md hover:bg-rose-50"
                    style={{
                      left: left + PIN_SIZE / 2 - 2,
                      top: top - PIN_SIZE / 2 - 8,
                    }}
                    title="Eliminar pin"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(null);
                      patchAnnotations((prev) => prev.filter((item) => item.id !== a.id));
                    }}
                  >
                    ×
                  </button>
                )}
                {active && a.text.trim() && (
                  <div
                    className="pointer-events-none absolute min-w-[220px] max-w-[520px] whitespace-pre-wrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-snug text-slate-800 shadow-xl"
                    style={{
                      left: left + PIN_SIZE / 2 + 10,
                      top: top - PIN_SIZE / 2,
                    }}
                  >
                    {a.text}
                  </div>
                )}
              </React.Fragment>
            );
          }

          const r = getRegionRect(a);
          const active = a.id === selectedId;
          const hs = 10;
          const handleCommon = 'pointer-events-auto absolute z-10 rounded-full border-2 border-white shadow';
          const handles: { h: ResizeHandle; style: React.CSSProperties }[] = [
            { h: 'nw', style: { width: hs, height: hs, left: r.left - hs / 2, top: r.top - hs / 2, background: colors.stroke } },
            { h: 'n', style: { width: hs, height: hs, left: r.left + r.width / 2 - hs / 2, top: r.top - hs / 2, background: colors.stroke } },
            { h: 'ne', style: { width: hs, height: hs, left: r.left + r.width - hs / 2, top: r.top - hs / 2, background: colors.stroke } },
            { h: 'w', style: { width: hs, height: hs, left: r.left - hs / 2, top: r.top + r.height / 2 - hs / 2, background: colors.stroke } },
            { h: 'e', style: { width: hs, height: hs, left: r.left + r.width - hs / 2, top: r.top + r.height / 2 - hs / 2, background: colors.stroke } },
            { h: 'sw', style: { width: hs, height: hs, left: r.left - hs / 2, top: r.top + r.height - hs / 2, background: colors.stroke } },
            { h: 's', style: { width: hs, height: hs, left: r.left + r.width / 2 - hs / 2, top: r.top + r.height - hs / 2, background: colors.stroke } },
            { h: 'se', style: { width: hs, height: hs, left: r.left + r.width - hs / 2, top: r.top + r.height - hs / 2, background: colors.stroke } },
          ];
          return (
            <div key={a.id}>
              <div
                role="presentation"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedId(a.id);
                }}
                onPointerDown={(e) => beginRegionBodyDrag(e, a.id)}
                style={{
                  position: 'absolute',
                  left: r.left,
                  top: r.top,
                  width: r.width,
                  height: r.height,
                  borderWidth: 2,
                  borderStyle: 'solid',
                  borderColor: colors.stroke,
                  background: colors.fill,
                }}
                className={`pointer-events-auto rounded-md ${
                  active ? 'outline outline-2 outline-sky-600 outline-offset-2' : ''
                }`}
              />
              {mode === 'idle' &&
                handles.map(({ h, style }) => (
                  <div
                    key={h}
                    role="presentation"
                    className={handleCommon}
                    style={{ ...style, position: 'absolute', cursor: `${h}-resize` }}
                    onPointerDown={(e) => beginRegionResize(e, a.id, h)}
                  />
                ))}
            </div>
          );
        })}
      </div>

      {annotationsVisible && draftRectPx && mode === 'region' && (
        <div
          className="pointer-events-none rounded-md border-2 border-dashed border-sky-600 bg-sky-400/25"
          style={{
            position: 'absolute',
            left: draftRectPx.left,
            top: draftRectPx.top,
            width: draftRectPx.width,
            height: draftRectPx.height,
          }}
        />
      )}

    </div>
  );
}
