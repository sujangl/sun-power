/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#0B0D11',
        obsidian: {
          950: '#0B0D11',
          900: '#11141A',
          850: '#161A22',
          800: '#1D222C',
          700: '#262C38',
          600: '#374051',
        },
        energy: {
          gold: '#FFC857',
          red: '#E63946',
          white: '#F4F5F7',
          secondary: '#D1D5DB',
          muted: '#9299A5',
          subtle: '#6B7280',
        },
        forest: {
          50: '#EEF7F2',
          100: '#D5ECE0',
          200: '#AED9C4',
          500: '#1D6B53',
          700: '#145142',
          800: '#104A3B',
          900: '#0D3B2E',
          950: '#07241C',
        },
        solar: {
          100: '#FFF4D6',
          300: '#FFD984',
          400: '#FFC857',
          500: '#EBB038',
          600: '#C9901D',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 6px 24px -10px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.04)',
        elevated: '0 18px 44px -16px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.06)',
        glow: '0 8px 24px -8px rgba(255, 200, 87, 0.28)',
      },
    },
  },
  plugins: [],
};
