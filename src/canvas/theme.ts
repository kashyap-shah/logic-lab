import { createContext, useContext } from 'react';

export type ThemeName = 'dark' | 'light';

/** Colours used inside the SVG board. Each theme supplies the full set. */
export interface BoardColors {
  sigOn: string; // logic 1
  sigOff: string; // logic 0
  symbol: string; // gate outlines and chip text
  muted: string;
  body: string; // part fill
  bodyEdge: string;
  select: string;
  switchOnFill: string;
  knobOff: string;
  ledOff: string;
  ledOnEdge: string;
  ledShine: string;
  notch: string;
  gridDot: string;
  gridMajor: string;
}

export const DARK: BoardColors = {
  sigOn: '#4ade80',
  sigOff: '#4b5563',
  symbol: '#e7e2d3',
  muted: '#8c99ad',
  body: '#1f2b3e',
  bodyEdge: '#3a4a63',
  select: '#f2b134',
  switchOnFill: '#1d4430',
  knobOff: '#3a475c',
  ledOff: '#263142',
  ledOnEdge: '#bbf7d0',
  ledShine: '#ffffff',
  notch: '#162030',
  gridDot: '#4a5e80',
  gridMajor: '#6a82a8',
};

export const LIGHT: BoardColors = {
  sigOn: '#1fb455',
  sigOff: '#a3acb9',
  symbol: '#1d2838',
  muted: '#5b6879',
  body: '#ffffff',
  bodyEdge: '#9aa7b8',
  select: '#d48a06',
  switchOnFill: '#dcfce7',
  knobOff: '#c5cdd8',
  ledOff: '#e3e8ef',
  ledOnEdge: '#15803d',
  ledShine: '#ffffff',
  notch: '#e8edf3',
  gridDot: '#b3bfcd',
  gridMajor: '#8798ae',
};

export const ThemeContext = createContext<BoardColors>(DARK);
export const useBoardColors = () => useContext(ThemeContext);
