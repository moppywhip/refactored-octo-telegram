/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        focus: {
          500: '#e11d48',
          600: '#be123c',
        },
        short: {
          500: '#10b981',
          600: '#059669',
        },
        long: {
          500: '#0ea5e9',
          600: '#0284c7',
        },
      },
      boxShadow: {
        glow: '0 0 0 6px rgb(255 255 255 / 0.06)',
      },
    },
  },
  plugins: [],
}

