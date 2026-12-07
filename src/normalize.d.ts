export interface NormalizedBrightspaceItem {
  uid: string;
  title: string;
  course_name: string;
  item_type: 'assignment' | 'quiz' | 'content';
  official_due_date: string;
  url: string | null;
}

export function toValidIsoDate(raw: unknown): string | null;

export function normalizeDropboxFolders(input: {
  orgUnitId: number | string;
  courseName: string;
  origin: string;
  folders: unknown;
}): NormalizedBrightspaceItem[];

export function normalizeQuizzes(input: {
  orgUnitId: number | string;
  courseName: string;
  origin: string;
  quizzesPayload: unknown;
}): NormalizedBrightspaceItem[];

export function normalizeContentToc(input: {
  orgUnitId: number | string;
  courseName: string;
  origin: string;
  toc: unknown;
}): NormalizedBrightspaceItem[];

export function dedupeItems(items: NormalizedBrightspaceItem[]): NormalizedBrightspaceItem[];
