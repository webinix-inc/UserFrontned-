/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#8B4513',
          dark: '#654321',
          light: '#D2691E',
        },
        secondary: {
          DEFAULT: '#DAA520',
          light: '#F4E4C1',
        },
        accent: {
          DEFAULT: '#2C5F2D',
          light: '#90C695',
        },
        bg: '#FFFEF9',
        surface: '#FFF9F0',
      },
      fontFamily: {
        heading: ['Oswald', 'Playfair Display', 'serif'],
        body: ['Inter', 'sans-serif'],
        accent: ['Cormorant Garamond', 'serif'],
      },
      fontWeight: {
        normal: '400',
        medium: '500',
        semibold: '600',
        bold: '700',
        extrabold: '800',
        black: '900',
      },
    },
  },
  plugins: [],
}

