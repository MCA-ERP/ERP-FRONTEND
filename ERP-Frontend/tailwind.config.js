/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Arial', 'sans-serif'],
      },
      colors: {
        // Official MCA Brand Guidelines Palette
        mca: {
          green: '#0A7F5B',        // Growth Green (Letter M)
          'green-deep': '#065740', // Deep Green
          'green-mint': '#D9EFE8', // Mint tint
          'green-light': '#D9EFE8',
          blue: 'rgb(var(--brand, 2 148 206) / <alpha-value>)',         // Class Blue (Lead UI color, Letter C)
          'blue-sky': 'rgb(var(--brand-sky, 220 239 249) / <alpha-value>)',   // Sky tint
          'blue-tint': 'rgb(var(--brand-tint, 65 175 218) / <alpha-value>)',  // 25% tint
          'blue-soft': 'rgb(var(--brand-soft, 129 202 231) / <alpha-value>)',  // 50% tint
          'blue-shade': 'rgb(var(--brand-shade, 2 111 155) / <alpha-value>)', // 25% shade
          'blue-dark': 'rgb(var(--brand-dark, 1 74 103) / <alpha-value>)',  // Deep shade
          'blue-deep': 'rgb(var(--brand-deep, 1 37 52) / <alpha-value>)',
          red: '#E53A35',          // Assist Red (Call to Action CTA, Letter A)
          'red-blush': '#FCE0DF',  // Blush tint
          'red-hover': '#AC2C28',  // Deep red hover
          ink: '#111827',          // Ink (Text neutral)
          cloud: '#F3F5F7',        // Cloud (Card/Neutral bg)
        },
        brand: {
          sky: 'rgb(var(--brand, 2 148 206) / <alpha-value>)',
          'sky-light': 'rgb(var(--brand-sky, 220 239 249) / <alpha-value>)',
          'sky-hover': 'rgb(var(--brand-shade, 2 111 155) / <alpha-value>)',
          'sky-dark': 'rgb(var(--brand-dark, 1 74 103) / <alpha-value>)',
          blue: 'rgb(var(--brand, 2 148 206) / <alpha-value>)',
          'blue-hover': 'rgb(var(--brand-shade, 2 111 155) / <alpha-value>)',
          'blue-light': 'rgb(var(--brand-sky, 220 239 249) / <alpha-value>)',
          red: '#E53A35',
          'red-hover': '#AC2C28',
          'red-light': '#FCE0DF',
          green: '#0A7F5B',
          'green-light': '#D9EFE8',
          cyan: 'rgb(var(--brand, 2 148 206) / <alpha-value>)',
          'cyan-light': 'rgb(var(--brand-sky, 220 239 249) / <alpha-value>)',
        }
      },
      boxShadow: {
        'glass': '0 10px 30px -5px rgba(2, 148, 206, 0.08), 0 0 15px -3px rgba(10, 127, 91, 0.05)',
        'glass-hover': '0 20px 40px -10px rgba(2, 148, 206, 0.2), 0 0 20px -3px rgba(2, 148, 206, 0.1)',
        'glow-sky': '0 0 20px rgba(2, 148, 206, 0.35)',
        'glow-blue': '0 0 20px rgba(2, 148, 206, 0.35)',
        'glow-red': '0 0 20px rgba(229, 58, 53, 0.35)',
      }
    },
  },
  // size-4, size-[18px] and the like (built into Tailwind from 3.4; this project is on 3.3)
  plugins: [require('tailwindcss/plugin')(({ matchUtilities, theme }) => matchUtilities({ size: (value) => ({ width: value, height: value }) }, { values: { ...theme('spacing'), full: '100%' } }))],
};
