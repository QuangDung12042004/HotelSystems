/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}"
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
          100: '#F6F4EF',
          200: '#ECE8DF',
          300: '#DFD9CC',
        },
        obsidian: {
          800: '#1B2534',
          900: '#101722',
          950: '#0A0F17',
        },
        forest: {
          50: '#EEF5F1',
          100: '#D6E8DF',
          200: '#A9CFBD',
          400: '#3D8B68',
          600: '#1D543D',
          700: '#153F2E',
          800: '#0E2C20',
          900: '#091E16',
          950: '#05120D',
        },
        champagne: {
          100: '#F8F1DF',
          200: '#EFE0BC',
          300: '#E5CFA0',
          400: '#D8B974',
          500: '#C8A253',
          600: '#A98438',
        },
      },
      boxShadow: {
        'soft': '0 1px 2px rgba(15, 23, 34, 0.04), 0 6px 20px rgba(15, 23, 34, 0.04)',
        'elevated': '0 4px 12px rgba(15, 23, 34, 0.06), 0 18px 40px rgba(15, 23, 34, 0.08)',
        'gold-glow': '0 8px 24px -6px rgba(200, 162, 83, 0.35)',
        'forest-page': '0 -24px 64px -16px rgba(5, 18, 13, 0.45)',
        'firefly-glow': '0 0 18px rgba(216, 185, 116, 0.8)',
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
          '0%': { opacity: '0', transform: 'scale(0.96)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'slide-in-right': 'slide-in-right 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'scale-in': 'scale-in 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards',
      },
    },
  },
  plugins: [],
};
