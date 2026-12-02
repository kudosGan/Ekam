/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: { DEFAULT: '#1c1c1e', raised: '#2a2a2d', border: '#3a3a3e' },
      },
    },
  },
  plugins: [],
};
