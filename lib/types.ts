export type DrawMode = 'idle' | 'pin' | 'region';

export type AnnotationBase = {
  id: string;
  urlKey: string;
  text: string;
  color: string;
  createdAt: string;
  coordinateSpace?: 'document' | 'scroll-container';
  scrollContainerSelector?: string;
  completed?: boolean;
};

export type PinAnnotation = AnnotationBase & {
  type: 'pin';
  /** Center X in % of document scrollWidth */
  x: number;
  /** Center Y in % of document scrollHeight */
  y: number;
};

export type RegionAnnotation = AnnotationBase & {
  type: 'region';
  /** Top-left X in % of document scrollWidth */
  x: number;
  /** Top-left Y in % of document scrollHeight */
  y: number;
  /** Width in % of document scrollWidth */
  width: number;
  /** Height in % of document scrollHeight */
  height: number;
};

export type Annotation = PinAnnotation | RegionAnnotation;

export type DraftRegion = {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  coordinateSpace?: 'document' | 'scroll-container';
  scrollContainerSelector?: string;
};

export type QaPanelState = {
  urlKey: string;
  mode: DrawMode;
  activeColor: string;
  keepCreating: boolean;
  annotationsVisible: boolean;
  annotations: Annotation[];
  selectedId: string | null;
  selected: Annotation | null;
};

export type QaPanelCommand =
  | { source: 'qa-sidepanel'; type: 'QA_GET_STATE' }
  | { source: 'qa-sidepanel'; type: 'QA_SET_MODE'; mode: DrawMode }
  | { source: 'qa-sidepanel'; type: 'QA_SET_ACTIVE_COLOR'; color: string }
  | { source: 'qa-sidepanel'; type: 'QA_SET_KEEP_CREATING'; keepCreating: boolean }
  | { source: 'qa-sidepanel'; type: 'QA_SET_ANNOTATIONS_VISIBLE'; visible: boolean }
  | { source: 'qa-sidepanel'; type: 'QA_SELECT'; id: string | null }
  | { source: 'qa-sidepanel'; type: 'QA_UPDATE_TEXT'; id: string; text: string }
  | { source: 'qa-sidepanel'; type: 'QA_UPDATE_COLOR'; id: string; color: string }
  | { source: 'qa-sidepanel'; type: 'QA_TOGGLE_COMPLETED'; id: string; completed: boolean }
  | { source: 'qa-sidepanel'; type: 'QA_DELETE'; id: string };

export type QaContentMessage = {
  source: 'qa-content';
  type: 'QA_STATE_CHANGED';
  state: QaPanelState;
};
