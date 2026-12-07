/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--color-canvas)',
        surface: 'var(--color-surface)',
        'surface-muted': 'var(--color-surface-muted)',
        ink: 'var(--color-text)',
        'ink-muted': 'var(--color-text-muted)',
        border: 'var(--color-border)',
        sage: 'var(--color-sage)',
        'sage-dark': 'var(--color-sage-dark)',
        blush: 'var(--color-blush)',
        taupe: 'var(--color-taupe)',
        success: 'var(--color-success)',
        warning: 'var(--color-warning)',
        danger: 'var(--color-error)',
        info: 'var(--color-info)',
        focus: 'var(--color-focus)',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        subtle: '0 2px 10px rgba(36, 35, 31, 0.06)',
        drawer: '0 8px 28px rgba(36, 35, 31, 0.12)',
      },
    },
  },
  plugins: [],
};
