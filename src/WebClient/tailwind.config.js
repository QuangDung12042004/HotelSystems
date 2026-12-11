import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    path.join(__dirname, 'index.html'),
    path.join(__dirname, 'src/**/*.{js,ts,jsx,tsx}'),
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        poetic: ['"Cormorant Garamond"', '"Playfair Display"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        ivory: {
          50: '#FCFBF8',
          100: '#F7F4EE',
          200: '#ECE6DA',
          300: '#DDD5C5',
        },
        obsidian: {
          800: '#1B2534',
          900: '#111917',
          950: '#09110E',
        },
        forest: {
          50: '#F1F6F3',
          100: '#DCE9E2',
          200: '#B4CFC1',
          400: '#3D7A5E',
          600: '#1F4F3B',
          700: '#173E2E',
          800: '#102C21',
          900: '#0B2017',
          950: '#071510',
        },
        champagne: {
          50: '#FBF8F1',
          100: '#F5EEDB',
          200: '#EBDCB9',
          300: '#DFC793',
          400: '#CFAF6C',
          500: '#BC964B',
          600: '#A37E38',
          700: '#87662A',
          800: '#6D5120',
          900: '#533D18',
        },
      },
      boxShadow: {
        'soft': '0 2px 10px rgba(11, 32, 23, 0.04), 0 10px 30px -10px rgba(11, 32, 23, 0.06)',
        'elevated': '0 8px 24px -6px rgba(11, 32, 23, 0.08), 0 24px 56px -18px rgba(11, 32, 23, 0.14)',
        'gold-glow': '0 10px 28px -8px rgba(188, 150, 75, 0.38)',
        'forest-page': '0 -20px 56px -18px rgba(7, 21, 16, 0.3)',
        'firefly-glow': '0 0 18px rgba(207, 175, 108, 0.7)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in-right': {
          '0%': { opacity: '0', transform: 'translateX(24px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.97)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'slide-in-right': 'slide-in-right 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'scale-in': 'scale-in 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards',
      },
    },
  },
  plugins: [],
};
