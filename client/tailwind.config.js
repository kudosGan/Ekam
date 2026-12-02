/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: { DEFAULT: 'var(--surface)', raised: 'var(--surface-raised)', border: 'var(--surface-border)' },
      },
    },
  },
  plugins: [],
};
