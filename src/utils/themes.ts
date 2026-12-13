import type { SurfaceFinish, ThemeId } from '../types/appointment';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  shortName: string;
  swatchHex: string;
  accentHex: string;
  isLight: boolean;
  description: string;
  nextInCycle: ThemeId;
}

/**
 * Exact cycle order requested:
 * Dark Red -> Black -> Classic Green -> Light Aqua -> Brown -> Light Yellow -> Dark Red
 * Plus direct bidirectional toggle support for Dark Red <-> Black & Dark Red <-> Classic Green
 */
export const THEME_ORDER: ThemeId[] = [
  'dark-red',
  'black',
  'classic-green',
  'light-aqua',
  'brown',
  'light-yellow',
];

export const THEMES: Record<ThemeId, ThemeMeta> = {
  'dark-red': {
    id: 'dark-red',
    name: 'Dark Red',
    shortName: 'Crimson',
    swatchHex: '#4C0D16',
    accentHex: '#FB7185',
    isLight: false,
    description: 'Deep burgundy crimson with warm rose highlights',
    nextInCycle: 'black',
  },
  black: {
    id: 'black',
    name: 'Obsidian Black',
    shortName: 'Black',
    swatchHex: '#0B0B0F',
    accentHex: '#F59E0B',
    isLight: false,
    description: 'Pure obsidian noir with champagne amber accents',
    nextInCycle: 'classic-green',
  },
  'classic-green': {
    id: 'classic-green',
    name: 'Classic Green',
    shortName: 'Green',
    swatchHex: '#063222',
    accentHex: '#34D399',
    isLight: false,
    description: 'Heritage forest green with crisp botanical mint',
    nextInCycle: 'light-aqua',
  },
  'light-aqua': {
    id: 'light-aqua',
    name: 'Light Aqua',
    shortName: 'Aqua',
    swatchHex: '#D8F8FC',
    accentHex: '#0E7490',
    isLight: true,
    description: 'Glacial aqua mist with deep oceanic cyan ink',
    nextInCycle: 'brown',
  },
  brown: {
    id: 'brown',
    name: 'Espresso Brown',
    shortName: 'Brown',
    swatchHex: '#2E1C16',
    accentHex: '#E6A972',
    isLight: false,
    description: 'Warm walnut & espresso umber with sand-gold trim',
    nextInCycle: 'light-yellow',
  },
  'light-yellow': {
    id: 'light-yellow',
    name: 'Light Yellow',
    shortName: 'Yellow',
    swatchHex: '#FEF9D7',
    accentHex: '#A16207',
    isLight: true,
    description: 'Sunlit vellum cream with rich ochre-bronze contrast',
    nextInCycle: 'dark-red',
  },
};

export const SURFACE_FINISHES: Record<
  SurfaceFinish,
  { id: SurfaceFinish; label: string; summary: string }
> = {
  liquid: {
    id: 'liquid',
    label: 'Liquid Glass',
    summary: 'Translucent blur with specular rim & fluid backdrop',
  },
  glass: {
    id: 'glass',
    label: 'Frosted Glass',
    summary: 'Architectural satin frosted transparency',
  },
  solid: {
    id: 'solid',
    label: 'Solid Matte',
    summary: 'Crisp opaque high-contrast studio finish',
  },
};

export function getNextCycleTheme(current: ThemeId): ThemeId {
  return THEMES[current]?.nextInCycle ?? 'dark-red';
}
