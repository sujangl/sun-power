/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#090B0F',
        obsidian: {
          950: '#090B0F',
          900: '#15191F',
          850: '#1A1F27',
          800: '#212731',
          700: '#2D3442',
        },
        energy: {
          gold: '#FFC857',
          red: '#E63946',
          white: '#F5F5F5',
          muted: '#9299A5',
        },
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
      },
      boxShadow: {
        card: '0 8px 28px -12px rgba(0, 0, 0, 0.45)',
        glow: '0 8px 24px -8px rgba(255, 200, 87, 0.28)',
      },
    },
  },
  plugins: [],
};
