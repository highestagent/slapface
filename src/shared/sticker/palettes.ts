import type { PaletteId } from './schema';

export interface StickerPalette {
  id: PaletteId;
  name: string;
  surface: string;
  surfaceElevated: string;
  surfaceChip: string;
  borderHairline: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  accent: string;
  positive: string;
  positiveSoft: string;
  negative: string;
  negativeSoft: string;
  dieCutBorder: string;
  isDark: boolean;
}

export const STICKER_PALETTES: Record<PaletteId, StickerPalette> = {
  'paper-ink': {
    id: 'paper-ink',
    name: 'Paper Ink',
    surface: '#FFFFFF',
    surfaceElevated: '#F7F9FB',
    surfaceChip: '#EFF3F7',
    borderHairline: '#E2E8F0',
    inkPrimary: '#111418',
    inkSecondary: '#4B5563',
    inkMuted: '#8B95A5',
    accent: '#0E9455',
    positive: '#0C8A4E',
    positiveSoft: '#E6F7EE',
    negative: '#D9383E',
    negativeSoft: '#FDECEC',
    dieCutBorder: '#FFFFFF',
    isDark: false,
  },
  'gecko-mint': {
    id: 'gecko-mint',
    name: 'Gecko Mint',
    surface: '#F3FCF7',
    surfaceElevated: '#E7F8EE',
    surfaceChip: '#D8F3E4',
    borderHairline: '#BCE8D0',
    inkPrimary: '#0B2418',
    inkSecondary: '#2C5943',
    inkMuted: '#5D8772',
    accent: '#0D9A57',
    positive: '#0A7E46',
    positiveSoft: '#CEF1DD',
    negative: '#D13B40',
    negativeSoft: '#FDE7E8',
    dieCutBorder: '#FFFFFF',
    isDark: false,
  },
  'obsidian-gold': {
    id: 'obsidian-gold',
    name: 'Obsidian',
    surface: '#14171D',
    surfaceElevated: '#1C2029',
    surfaceChip: '#252A36',
    borderHairline: '#2E3442',
    inkPrimary: '#F8FAFC',
    inkSecondary: '#B3BDCB',
    inkMuted: '#727D8F',
    accent: '#F59E0B',
    positive: '#34D399',
    positiveSoft: '#133529',
    negative: '#FB7185',
    negativeSoft: '#3B1921',
    dieCutBorder: '#FFFFFF',
    isDark: true,
  },
  'slate-cobalt': {
    id: 'slate-cobalt',
    name: 'Slate Cobalt',
    surface: '#F6F9FE',
    surfaceElevated: '#ECF2FC',
    surfaceChip: '#E1EBFA',
    borderHairline: '#CBD8F0',
    inkPrimary: '#111F3D',
    inkSecondary: '#3E5178',
    inkMuted: '#7285AA',
    accent: '#2563EB',
    positive: '#0D8E52',
    positiveSoft: '#DFF5EA',
    negative: '#D9383E',
    negativeSoft: '#FCE8E9',
    dieCutBorder: '#FFFFFF',
    isDark: false,
  },
  'terracotta-cream': {
    id: 'terracotta-cream',
    name: 'Warm Print',
    surface: '#FCF7F1',
    surfaceElevated: '#F6ECE1',
    surfaceChip: '#EFE1D1',
    borderHairline: '#E3CFB9',
    inkPrimary: '#241712',
    inkSecondary: '#664B3E',
    inkMuted: '#997C6D',
    accent: '#D95D39',
    positive: '#15804A',
    positiveSoft: '#E3F4EA',
    negative: '#C93636',
    negativeSoft: '#FCE6E6',
    dieCutBorder: '#FFFFFF',
    isDark: false,
  },
  'cyber-lime': {
    id: 'cyber-lime',
    name: 'Gecko Volt',
    surface: '#101512',
    surfaceElevated: '#17201A',
    surfaceChip: '#212D25',
    borderHairline: '#2B3B31',
    inkPrimary: '#F5FAF6',
    inkSecondary: '#A8BEB0',
    inkMuted: '#6A8373',
    accent: '#9FE83A',
    positive: '#9FE83A',
    positiveSoft: '#223616',
    negative: '#FF6B72',
    negativeSoft: '#3A191D',
    dieCutBorder: '#FFFFFF',
    isDark: true,
  },
};

export const STAMP_TONES = {
  emerald: { bg: '#0E9455', fg: '#FFFFFF', border: '#0E9455' },
  ink: { bg: '#111418', fg: '#FFFFFF', border: '#111418' },
  coral: { bg: '#E5484D', fg: '#FFFFFF', border: '#E5484D' },
  amber: { bg: '#E68A00', fg: '#FFFFFF', border: '#E68A00' },
  violet: { bg: '#6D4AFF', fg: '#FFFFFF', border: '#6D4AFF' },
} as const;
