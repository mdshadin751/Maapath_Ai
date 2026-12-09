/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        alabaster: 'rgb(var(--mp-bg) / <alpha-value>)',
        'canvas-sub': 'rgb(var(--mp-bg-subtle) / <alpha-value>)',
        surface: 'rgb(var(--mp-surface) / <alpha-value>)',
        blush: 'rgb(var(--mp-blush) / <alpha-value>)',
        'blush-bg': 'rgb(var(--mp-bg) / <alpha-value>)',
        'blush-tint': 'rgb(var(--mp-tint-teal) / <alpha-value>)',
        'peach-soft': 'rgb(var(--mp-tint-amber) / <alpha-value>)',
        sage: 'rgb(var(--mp-tint-sage) / <alpha-value>)',
        'crimson-tint': 'rgb(var(--mp-tint-crimson) / <alpha-value>)',
        'rose-coral': 'rgb(var(--mp-accent) / <alpha-value>)',
        'rose-deep': 'rgb(var(--mp-accent-deep) / <alpha-value>)',
        'accent-text': 'rgb(var(--mp-accent-text) / <alpha-value>)',
        'crimson-text': 'rgb(var(--mp-crimson-text) / <alpha-value>)',
        'border-warm': 'rgb(var(--mp-border) / <alpha-value>)',
        'teal-brand': 'rgb(var(--mp-teal) / <alpha-value>)',
        terracotta: 'rgb(var(--mp-amber) / <alpha-value>)',
        'crimson-alert': 'rgb(var(--mp-crimson) / <alpha-value>)',
        'ink-primary': 'rgb(var(--mp-ink) / <alpha-value>)',
        'ink-muted': 'rgb(var(--mp-ink-muted) / <alpha-value>)',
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
