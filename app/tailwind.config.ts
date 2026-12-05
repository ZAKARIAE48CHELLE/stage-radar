import type { Config } from 'tailwindcss';
import defaultColors from 'tailwindcss/colors';

// Stage Radar direction: graphite neutrals, one phosphor-teal accent.
// `blue`/`indigo`/`teal` are remapped to the accent so every existing accent class follows it.
// `purple` falls back to graphite; `emerald` (paid, success) becomes olive so "good" never reads as the accent.
const phosphor = {
  50: '#effaf8',
  100: '#d5f2ec',
  200: '#aee4da',
  300: '#7dcfc2',
  400: '#47b3a5',
  500: '#20968a',
  600: '#0f766e',
  700: '#0d5f59',
  800: '#0e4c48',
  900: '#0f3f3c',
  950: '#052523',
};

const graphite = {
  50: '#f7f7f6',
  100: '#efefed',
  200: '#e2e2df',
  300: '#cbcbc7',
  400: '#9b9b96',
  500: '#72726d',
  600: '#575753',
  700: '#43433f',
  800: '#2c2c29',
  900: '#1c1c1a',
  950: '#111110',
};

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: phosphor,
        blue: phosphor,
        indigo: phosphor,
        teal: phosphor,
        purple: graphite,
        emerald: defaultColors.lime,
        slate: graphite,
        gray: graphite,
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      transitionTimingFunction: {
        DEFAULT: 'cubic-bezier(0.2, 0, 0, 1)',
      },
      transitionDuration: {
        DEFAULT: '150ms',
      },
    },
  },
  plugins: [],
} satisfies Config;
