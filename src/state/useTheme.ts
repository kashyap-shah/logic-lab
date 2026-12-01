import { useEffect, useState } from 'react';
import type { ThemeName } from '../canvas/theme';

const KEY = 'logic-sim:theme';
const META_COLOR: Record<ThemeName, string> = { dark: '#0e1520', light: '#ffffff' };

function initialTheme(): ThemeName {
  const set = document.documentElement.dataset.theme;
  if (set === 'light' || set === 'dark') return set;
  return matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

/** Light/dark theme, saved in this browser. Defaults to the system setting. */
export function useTheme() {
  const [theme, setTheme] = useState<ThemeName>(initialTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLOR[theme]);
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* storage blocked: theme still applies for this session */
    }
  }, [theme]);
  return { theme, toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')) };
}
