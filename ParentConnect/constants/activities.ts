export type ActivityMode = 'family' | 'local';

export interface ActivityCategory {
  id: string;
  label: string;
  icon: string;
  color: string;
  bgColor: string;
  eventTypes?: string[];
}

export const ACTIVITY_CATEGORIES: ActivityCategory[] = [
  {
    id: 'all',
    label: 'All',
    icon: 'apps',
    color: '#2d8f6f',
    bgColor: '#e8f5f0',
  },
  {
    id: 'playgroup',
    label: 'Playgroups',
    icon: 'people',
    color: '#10b981',
    bgColor: '#dcfce7',
    eventTypes: ['playgroup'],
  },
  {
    id: 'outdoor',
    label: 'Parks & Outdoor',
    icon: 'leaf',
    color: '#22c55e',
    bgColor: '#f0fdf4',
  },
  {
    id: 'sports',
    label: 'Sports & Swim',
    icon: 'football',
    color: '#3b82f6',
    bgColor: '#eff6ff',
  },
  {
    id: 'arts',
    label: 'Arts & Music',
    icon: 'musical-notes',
    color: '#a855f7',
    bgColor: '#faf5ff',
  },
  {
    id: 'library',
    label: 'Library & Story',
    icon: 'book',
    color: '#f59e0b',
    bgColor: '#fffbeb',
  },
  {
    id: 'holiday',
    label: 'Holiday Fun',
    icon: 'sunny',
    color: '#f97316',
    bgColor: '#fff7ed',
    eventTypes: ['special', 'regular'],
  },
];

export const DATE_PRESETS = [
  { id: 'any', label: 'Any time' },
  { id: 'today', label: 'Today' },
  { id: 'weekend', label: 'This weekend' },
  { id: 'week', label: 'Next 7 days' },
] as const;

export type DatePresetId = (typeof DATE_PRESETS)[number]['id'];

export function getDateRange(preset: DatePresetId): { date_from?: string; date_to?: string } {
  const now = new Date();
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });

  if (preset === 'any') return {};

  if (preset === 'today') {
    const s = fmt(now);
    return { date_from: s, date_to: s };
  }

  if (preset === 'weekend') {
    const day = now.getDay();
    const sat = new Date(now);
    sat.setDate(now.getDate() + ((6 - day + 7) % 7 || (day === 6 ? 0 : 6 - day)));
    const sun = new Date(sat);
    sun.setDate(sat.getDate() + (day === 0 ? 0 : 1));
    if (day === 0) {
      return { date_from: fmt(now), date_to: fmt(now) };
    }
    return { date_from: fmt(sat), date_to: fmt(sun) };
  }

  // week
  const end = new Date(now);
  end.setDate(now.getDate() + 7);
  return { date_from: fmt(now), date_to: fmt(end) };
}
