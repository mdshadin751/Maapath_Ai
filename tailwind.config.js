/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        alabaster: '#FAF9F6',
        surface: '#FFFFFF',
        blush: '#FDF2EA',
        'blush-bg': '#FFF8F9',
        'blush-tint': '#FFEFF2',
        'peach-soft': '#FFF3EC',
        sage: '#EDF7F4',
        'rose-coral': '#E85D75',
        'rose-deep': '#D64560',
        'border-warm': '#E6E2DA',
        'teal-brand': '#0F766E',
        terracotta: '#E07A5F',
        'crimson-alert': '#DC2626',
        'ink-primary': '#1E293B',
        'ink-muted': '#64748B',
      },
      fontFamily: {
        bn: ['"Hind Siliguri"', 'sans-serif'],
        en: ['"Plus Jakarta Sans"', 'sans-serif'],
        sans: ['"Hind Siliguri"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        hairline: '0 1px 2px rgba(15, 23, 42, 0.04)',
      },
    },
  },
  plugins: [],
};
