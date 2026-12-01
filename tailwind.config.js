/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        ink: { DEFAULT: '#0f172a', soft: '#475569' },
        brand: { 50: '#eef4ff', 100: '#dbe7ff', 400: '#5b8cff', 500: '#3b6ef5', 600: '#2a56d6', 700: '#2243a8' },
        seg: {
          champions: '#10b981',
          atrisk: '#f59e0b',
          newp: '#3b82f6',
          lost: '#94a3b8',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,23,42,.04), 0 8px 24px -12px rgba(15,23,42,.18)',
      },
    },
  },
  plugins: [],
};
