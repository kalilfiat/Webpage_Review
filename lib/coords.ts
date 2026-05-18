export function getDocSize(): { w: number; h: number } {
  const el = document.documentElement;
  return { w: el.scrollWidth, h: el.scrollHeight };
}

export type ScrollAnchor = {
  selector: string;
  element: HTMLElement;
};

const QA_SCROLL_ATTR = 'data-qa-review-scroll-root';
let scrollRootId = 0;

function esc(value: string): string {
  return CSS.escape(value);
}

function buildElementSelector(el: HTMLElement): string | null {
  if (el.id) return `#${esc(el.id)}`;

  const parts: string[] = [];
  let current: HTMLElement | null = el;
  while (current && current !== document.body && current !== document.documentElement) {
    const parent: HTMLElement | null = current.parentElement;
    if (!parent) return null;
    const tag = current.tagName.toLowerCase();
    const currentTag = current.tagName;
    const siblings = Array.from(parent.children).filter((child) => child.tagName === currentTag);
    const index = siblings.indexOf(current) + 1;
    parts.unshift(`${tag}:nth-of-type(${Math.max(index, 1)})`);
    current = parent;
  }

  return parts.length ? `body > ${parts.join(' > ')}` : null;
}

function selectorPointsToElement(selector: string, el: HTMLElement): boolean {
  try {
    return document.querySelector(selector) === el;
  } catch {
    return false;
  }
}

function isScrollableElement(el: HTMLElement): boolean {
  const style = getComputedStyle(el);
  const y = style.overflowY;
  const x = style.overflowX;
  const canScrollY = /(auto|scroll|overlay)/.test(y) && el.scrollHeight > el.clientHeight + 4;
  const canScrollX = /(auto|scroll|overlay)/.test(x) && el.scrollWidth > el.clientWidth + 4;
  return canScrollY || canScrollX;
}

export function getScrollAnchorFromPoint(target: EventTarget | null): ScrollAnchor | null {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.documentElement && el !== document.body) {
    if (el instanceof HTMLElement && isScrollableElement(el)) {
      let selector = buildElementSelector(el);
      if (!selector || !selectorPointsToElement(selector, el)) {
        selector = el.getAttribute(QA_SCROLL_ATTR);
      }
      if (!selector) {
        const attrValue = `qa-scroll-${Date.now().toString(36)}-${(scrollRootId += 1).toString(36)}`;
        el.setAttribute(QA_SCROLL_ATTR, attrValue);
        selector = `[${QA_SCROLL_ATTR}="${attrValue}"]`;
      }
      return { selector, element: el };
    }
    el = el.parentElement;
  }
  return null;
}

export function getScrollAnchorBySelector(selector?: string): HTMLElement | null {
  if (!selector) return null;
  const el = document.querySelector(selector);
  return el instanceof HTMLElement ? el : null;
}

export function clientPointToAnchorPercent(
  clientX: number,
  clientY: number,
  anchor: HTMLElement,
): { x: number; y: number } {
  const rect = anchor.getBoundingClientRect();
  const w = anchor.scrollWidth;
  const h = anchor.scrollHeight;
  if (w <= 0 || h <= 0) return { x: 0, y: 0 };
  const x = ((clientX - rect.left + anchor.scrollLeft) / w) * 100;
  const y = ((clientY - rect.top + anchor.scrollTop) / h) * 100;
  return { x, y };
}

/** Document point as percent of scroll width/height (0–100+ allowed if overflow). */
export function clientPointToDocPercent(clientX: number, clientY: number): { x: number; y: number } {
  const { w, h } = getDocSize();
  if (w <= 0 || h <= 0) return { x: 0, y: 0 };
  const x = ((clientX + window.scrollX) / w) * 100;
  const y = ((clientY + window.scrollY) / h) * 100;
  return { x, y };
}

/** Top-left of pin marker in viewport px (pin x,y are center %). */
export function pinCenterPercentToClientLeftTop(xPct: number, yPct: number): { left: number; top: number } {
  const { w, h } = getDocSize();
  const cx = (xPct / 100) * w - window.scrollX;
  const cy = (yPct / 100) * h - window.scrollY;
  return { left: cx, top: cy };
}

/** Top-left of pin marker in document px (pin x,y are center %). */
export function pinCenterPercentToDocLeftTop(xPct: number, yPct: number): { left: number; top: number } {
  const { w, h } = getDocSize();
  return { left: (xPct / 100) * w, top: (yPct / 100) * h };
}

export function regionPercentToClientRect(
  xPct: number,
  yPct: number,
  wPct: number,
  hPct: number,
): { left: number; top: number; width: number; height: number } {
  const { w, h } = getDocSize();
  const left = (xPct / 100) * w - window.scrollX;
  const top = (yPct / 100) * h - window.scrollY;
  const width = (wPct / 100) * w;
  const height = (hPct / 100) * h;
  return { left, top, width, height };
}

export function regionPercentToDocRect(
  xPct: number,
  yPct: number,
  wPct: number,
  hPct: number,
): { left: number; top: number; width: number; height: number } {
  const { w, h } = getDocSize();
  const left = (xPct / 100) * w;
  const top = (yPct / 100) * h;
  const width = (wPct / 100) * w;
  const height = (hPct / 100) * h;
  return { left, top, width, height };
}

export function normalizeRect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
): { x: number; y: number; width: number; height: number } {
  const x = Math.min(ax, bx);
  const y = Math.min(ay, by);
  const width = Math.abs(bx - ax);
  const height = Math.abs(by - ay);
  return { x, y, width, height };
}

export function anchorPinPercentToClientLeftTop(
  xPct: number,
  yPct: number,
  anchor: HTMLElement,
): { left: number; top: number } {
  const rect = anchor.getBoundingClientRect();
  return {
    left: rect.left + (xPct / 100) * anchor.scrollWidth - anchor.scrollLeft,
    top: rect.top + (yPct / 100) * anchor.scrollHeight - anchor.scrollTop,
  };
}

export function anchorRegionPercentToClientRect(
  xPct: number,
  yPct: number,
  wPct: number,
  hPct: number,
  anchor: HTMLElement,
): { left: number; top: number; width: number; height: number } {
  const rect = anchor.getBoundingClientRect();
  return {
    left: rect.left + (xPct / 100) * anchor.scrollWidth - anchor.scrollLeft,
    top: rect.top + (yPct / 100) * anchor.scrollHeight - anchor.scrollTop,
    width: (wPct / 100) * anchor.scrollWidth,
    height: (hPct / 100) * anchor.scrollHeight,
  };
}
