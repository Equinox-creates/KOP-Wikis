export interface WikiRevision {
  id: string;
  message: string;
  author: string;
  timestamp: string;
  content: string;
}

export interface WikiPage {
  id: string;
  slug: string;
  path: string;
  title: string;
  folder: string;
  content: string;
  updatedAt: string;
  author: string;
  revisions: WikiRevision[];
}

export interface TocHeading {
  id: string;
  text: string;
  level: number;
}

export type ActiveTab = 'wiki' | 'history' | 'publishing' | 'markdown' | 'feedback';

export interface DiffLine {
  type: 'context' | 'add' | 'remove';
  oldNum: number | null;
  newNum: number | null;
  text: string;
}
