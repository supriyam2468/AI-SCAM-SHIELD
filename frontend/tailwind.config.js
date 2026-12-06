/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        skin: {
          50: '#FDF9F5',
          100: '#FAF2EA',
          200: '#F4E5D6',
          300: '#EAD3BE',
          400: '#DFBE9F'
        },
        navy: {
          900: '#172554',
          800: '#1E3A8A'
        },
        brand: {
          blue: '#2563EB',
          teal: '#0D9488'
        }
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Kannada"', '"Noto Sans Devanagari"', 'sans-serif']
      }
    }
  },
  plugins: []
};
