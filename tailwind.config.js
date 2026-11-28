/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Geist', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['Geist Mono', 'ui-monospace', 'monospace'],
      },
      colors: {
        brand: {
          bg: '#0b0d12',
          surface: '#11141c',
          raised: '#171c26',
          border: 'rgba(238, 240, 245, 0.08)',
          'border-focus': 'rgba(238, 240, 245, 0.22)',
          accent: '#ffffff',
          'accent-muted': '#8892a4',
        },
      },
    },
  },
  plugins: [],
}
