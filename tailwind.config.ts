import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{vue,ts}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef6f4',
          100: '#d6eae5',
          200: '#aed5cb',
          300: '#7dbaac',
          400: '#4f9a8a',
          500: '#357f70',
          600: '#28655a',
          700: '#22524a',
          800: '#1e433d',
          900: '#1b3833',
        },
      },
      fontFamily: {
        sans: ['"Segoe UI"', 'Tahoma', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config
