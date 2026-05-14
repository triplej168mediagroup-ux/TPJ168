export enum Page {
  SETUP = 'setup',
  BOARD = 'board',
  SCHEDULE = 'schedule',
  STANDINGS = 'standings',
  KNOCKOUT_16 = 'knockout_16',
  KNOCKOUT_8 = 'knockout_8',
  KNOCKOUT_FINAL = 'knockout_final',
}

export interface Match {
  id: string;
  t1: string;
  t2: string;
  t1Placeholder?: string;
  t2Placeholder?: string;
  t1Source?: { type: 'win' | 'loss' | 'fixed'; matchId: string };
  t2Source?: { type: 'win' | 'loss' | 'fixed'; matchId: string };
  group: string;
  s1: number | null;
  s2: number | null;
  p1?: number | null;
  p2?: number | null;
  field: number;
  idx: number;
  time: string;
}

export interface TeamStats {
  p: number;
  pts: number;
  gd: number;
  name: string;
  logo?: string; // Base64 or URL
}

export type FontSettings = {
  headerFont: string;
  bodyFont: string;
  headerSize: number; // in px
  bodySize: number; // in px
};
