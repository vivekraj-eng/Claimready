/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        'surface-elevated': 'var(--bg-elevated)',
        'surface-muted': 'var(--bg-muted)',
        border: 'var(--border-hairline)',
        'text-primary': 'var(--text-primary)',
        'text-secondary': 'var(--text-secondary)',
        'text-muted': 'var(--text-muted)',
        accent: {
          DEFAULT: 'var(--accent)',
          hover: 'var(--accent-hover)',
          soft: 'var(--accent-soft)',
          foreground: '#FFFDF9',
        },
        ambermark: {
          DEFAULT: 'var(--amber)',
          soft: 'var(--amber-soft)',
          border: 'var(--amber-border)',
        },
        status: {
          green: {
            bg: 'var(--status-green-bg)',
            text: 'var(--status-green-text)',
            border: 'var(--status-green-border)',
          },
          amber: {
            bg: 'var(--status-amber-bg)',
            text: 'var(--status-amber-text)',
            border: 'var(--status-amber-border)',
          },
          red: {
            bg: 'var(--status-red-bg)',
            text: 'var(--status-red-text)',
            border: 'var(--status-red-border)',
          },
        },
      },
      borderRadius: {
        card: '14px',
        control: '10px',
      },
    },
  },
  plugins: [],
};
