/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F6FAF7',
        forest: {
          50: '#EEF7F2',
          100: '#D5ECE0',
          200: '#AED9C4',
          500: '#1D6B53',
          700: '#145142',
          800: '#0F4336',
          900: '#0D3B2E',
          950: '#07241C',
        },
        solar: {
          100: '#F2FCD8',
          300: '#BEF264',
          400: '#A3E635',
          500: '#84CC16',
          600: '#65A30D',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 8px 30px -12px rgba(13, 59, 46, 0.10)',
        glow: '0 12px 32px -10px rgba(163, 230, 53, 0.35)',
      },
    },
  },
  plugins: [],
};
