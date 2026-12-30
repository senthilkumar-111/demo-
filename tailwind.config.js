/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    screens: {
      xs: '360px',
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1440px',
    },
    extend: {
      colors: {
        agri: {
          primary: '#1F6B3A',
          'primary-hover': '#17522C',
          'primary-tint': '#E8F3EC',
          earth: '#8A5A2B',
          'earth-hover': '#704821',
          amber: '#E0A526',
          'amber-text': '#7A5300',
          bg: '#FAF8F2',
          surface: '#FFFFFF',
          'surface-alt': '#F2EFE6',
          text: '#1F2A22',
          muted: '#4A584E',
          border: '#C7C2B4',
          'border-strong': '#6F7A71',
          error: '#B3261E',
          'error-bg': '#FCECEB',
          focus: '#0F4C81',
        },
      },
      fontFamily: {
        sans: [
          'Noto Sans',
          'Noto Sans Tamil',
          'Noto Sans Devanagari',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
      },
      borderRadius: {
        sm: '6px',
        md: '10px',
        lg: '16px',
      },
      boxShadow: {
        card: '0 1px 3px rgba(31, 42, 34, 0.08)',
        sticky: '0 -2px 8px rgba(31, 42, 34, 0.10)',
        modal: '0 8px 24px rgba(31, 42, 34, 0.16)',
      },
    },
  },
  plugins: [],
};
