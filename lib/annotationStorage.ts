import type { Annotation } from './types';

export const ANNOTATIONS_STORAGE_KEY = 'qaWebAnnotationsV1';

export type AnnotationStore = Record<string, Annotation[]>;

export async function loadAnnotationsForUrl(urlKey: string): Promise<Annotation[]> {
  const raw = await browser.storage.local.get(ANNOTATIONS_STORAGE_KEY);
  const all = (raw[ANNOTATIONS_STORAGE_KEY] as AnnotationStore | undefined) ?? {};
  return all[urlKey] ?? [];
}

export async function saveAnnotationsForUrl(urlKey: string, list: Annotation[]): Promise<void> {
  const raw = await browser.storage.local.get(ANNOTATIONS_STORAGE_KEY);
  const all: AnnotationStore = { ...((raw[ANNOTATIONS_STORAGE_KEY] as AnnotationStore | undefined) ?? {}) };
  all[urlKey] = list;
  await browser.storage.local.set({ [ANNOTATIONS_STORAGE_KEY]: all });
}
