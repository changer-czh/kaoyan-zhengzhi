import type { PaletteId } from './types';

export interface PaletteMeta {
  id: PaletteId;
  name: string;
  pairLabel: string;
  colorA: string;
  colorB: string;
  lightThemeColor: string;
  darkThemeColor: string;
}

export const DEFAULT_PALETTE: PaletteId = 'yanhong';

export const PALETTES: PaletteMeta[] = [
  {
    id: 'yanhong',
    name: '胭红 · 沉绿',
    pairLabel: '默认',
    colorA: 'rgb(204, 51, 85)',
    colorB: 'rgb(55, 124, 137)',
    lightThemeColor: '#fcf8f9',
    darkThemeColor: '#151214',
  },
  {
    id: 'luozi',
    name: '萝紫 · 藏蓝',
    pairLabel: '清冷',
    colorA: 'rgb(133, 124, 204)',
    colorB: 'rgb(82, 105, 187)',
    lightThemeColor: '#f7f8fd',
    darkThemeColor: '#12131a',
  },
  {
    id: 'xingtian',
    name: '杏田 · 禾绿',
    pairLabel: '明朗',
    colorA: 'rgb(242, 181, 133)',
    colorB: 'rgb(73, 149, 100)',
    lightThemeColor: '#fcf9f4',
    darkThemeColor: '#141512',
  },
  {
    id: 'juanfen',
    name: '绢粉 · 青蓝',
    pairLabel: '澄澈',
    colorA: 'rgb(227, 137, 163)',
    colorB: 'rgb(27, 89, 171)',
    lightThemeColor: '#faf8fc',
    darkThemeColor: '#12141a',
  },
  {
    id: 'jiaocheng',
    name: '椒橙 · 禾绿',
    pairLabel: '元气',
    colorA: 'rgb(250, 131, 75)',
    colorB: 'rgb(24, 134, 76)',
    lightThemeColor: '#fdf8f5',
    darkThemeColor: '#151311',
  },
  {
    id: 'wuzi',
    name: '雾紫 · 青溪',
    pairLabel: '仙气',
    colorA: 'rgb(183, 151, 235)',
    colorB: 'rgb(82, 182, 158)',
    lightThemeColor: '#f9f7fd',
    darkThemeColor: '#131218',
  },
  {
    id: 'suzhi',
    name: '素纸 · 朱砂',
    pairLabel: '经典',
    colorA: 'rgb(163, 59, 44)',
    colorB: 'rgb(42, 100, 86)',
    lightThemeColor: '#f5f1e8',
    darkThemeColor: '#161513',
  },
];

export const PALETTE_MAP: Record<PaletteId, PaletteMeta> = Object.fromEntries(
  PALETTES.map((p) => [p.id, p])
) as Record<PaletteId, PaletteMeta>;
