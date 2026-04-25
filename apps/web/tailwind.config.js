/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'bg-deep': '#060B14',
        'bg-base': '#0B1322',
        'bg-surface': '#111B2E',
        'bg-elevated': '#162237',
        'bg-highlight': '#1B2940',
        gold: '#F59E0B',
        'gold-bright': '#FBBF24',
        purple: '#8B5CF6',
        cyan: '#06B6D4',
      },
      fontFamily: {
        orbitron: ['Orbitron', 'monospace'],
        exo: ['Exo 2', 'system-ui', 'sans-serif'],
      },
      animation: {
        'ticker': 'ticker-scroll 30s linear infinite',
        'pulse-glow': 'pulse-glow 2s ease-in-out infinite',
        'spin-slow': 'spin-slow 8s linear infinite',
      },
    },
  },
  plugins: [],
}
