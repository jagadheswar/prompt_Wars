/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'monospace'],
      },
      colors: {
        ink: { 900: '#050912', 800: '#080e1b', 700: '#0d1626', 600: '#131f33' },
        cyan: { glow: '#22d3ee' },
      },
      keyframes: {
        pulseSoft: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.45' } },
        scan: { '0%': { transform: 'translateY(-100%)' }, '100%': { transform: 'translateY(600%)' } },
      },
      animation: {
        pulseSoft: 'pulseSoft 1.6s ease-in-out infinite',
        scan: 'scan 4s linear infinite',
      },
    },
  },
  plugins: [],
};
