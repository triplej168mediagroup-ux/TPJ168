import { Match } from './types';

export function generateGroupLabel(index: number): string {
  let label = "";
  let i = index;
  while (i >= 0) {
    label = String.fromCharCode((i % 26) + 65) + label;
    i = Math.floor(i / 26) - 1;
  }
  return label;
}

export function calculateTime(startTime: string, offsetMinutes: number): string {
  const [h, m] = startTime.split(':').map(Number);
  const totalMinutes = h * 60 + m + offsetMinutes;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

export function buildInterleavedSequence(groups: string[], allMatches: Record<string, Omit<Match, 'id' | 'idx' | 'time' | 'field'>[]>): Omit<Match, 'id' | 'idx' | 'time' | 'field'>[] {
  let sequence: Omit<Match, 'id' | 'idx' | 'time' | 'field'>[] = [];
  let pointers = groups.reduce((acc, g) => ({ ...acc, [g]: 0 }), {} as Record<string, number>);
  let active = true;
  while (active) {
    active = false;
    groups.forEach(g => {
      if (allMatches[g] && pointers[g] < allMatches[g].length) {
        sequence.push(allMatches[g][pointers[g]]);
        pointers[g]++;
        active = true;
      }
    });
  }
  return sequence;
}
