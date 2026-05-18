/**
 * Stable key for the current page: origin + path + query, no hash.
 * Hash is ignored because it often changes without server navigation.
 */
export function getUrlKey(href: string = location.href): string {
  try {
    const u = new URL(href);
    return `${u.origin}${u.pathname}${u.search}`;
  } catch {
    return location.origin + location.pathname + location.search;
  }
}
