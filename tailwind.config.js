/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // AntiGaspi — couleur d'accent emerald (vert anti-gaspi)
        brand: {
          50:  '#ECFDF5',
          100: '#D1FAE5',
          200: '#A7F3D0',
          300: '#6EE7B7',
          400: '#34D399',
          500: '#10B981',  // <-- couleur principale AntiGaspi
          600: '#059669',  // hover
          700: '#047857',
          800: '#065F46',
          900: '#064E3B',
        },
        // Couleurs sémantiques pour les DLC (codes couleur du frigo)
        dlc: {
          urgent: '#EF4444',  // rouge — DLC <= 1 jour
          warning: '#F59E0B', // orange — DLC <= 3 jours
          ok: '#10B981',      // vert — DLC > 3 jours
        },
        dark: {
          base:    '#0A0A0A',
          card:    '#1F1F1F',
          input:   '#141414',
          border:  '#2A2A2A',
          hover:   '#262626',
        },
        light: {
          base:    '#FFFFFF',
          card:    '#F9FAFB',
          input:   '#F3F4F6',
          border:  '#E5E7EB',
          hover:   '#F3F4F6',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.25rem',
      },
      animation: {
        'fade-in': 'fadeIn 200ms ease-in-out',
        'slide-up': 'slideUp 200ms ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
}
