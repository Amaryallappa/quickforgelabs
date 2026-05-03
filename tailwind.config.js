/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: '#FFFFFF',
          secondary: '#F8FAFC',
          card: '#FFFFFF',
          elevated: '#F1F5F9',
        },
        brand: {
          charcoal: '#2D3748',
          'charcoal-light': '#4A5568',
          'charcoal-dark': '#1A202C',
        },
        accent: {
          cyan: '#00C8E8',
          'cyan-light': '#33D6EE',
          'cyan-dark': '#0099B4',
          glow: 'rgba(0,200,232,0.15)',
          // keep 'blue' aliases so existing code doesn't break
          blue: '#00C8E8',
          'blue-light': '#33D6EE',
          'blue-dark': '#0099B4',
        },
        border: {
          DEFAULT: 'rgba(255,255,255,0.07)',
          blue: 'rgba(0,200,232,0.3)',
          cyan: 'rgba(0,200,232,0.3)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'grid-pattern':
          "url(\"data:image/svg+xml,%3Csvg width='24' height='24' viewBox='0 0 24 24' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M11 9h2v2h2v2h-2v2h-2v-2h-2v-2h2V9z' fill='%231A202C' fill-opacity='0.12'/%3E%3C/svg%3E\")",
      },
      animation: {
        'float': 'float 6s ease-in-out infinite',
        'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
        'slide-up': 'slideUp 0.6s ease-out',
        'fade-in': 'fadeIn 0.5s ease-out',
        'shimmer': 'shimmer 2s linear infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(0,200,232,0.3)' },
          '50%': { boxShadow: '0 0 50px rgba(0,200,232,0.7)' },
        },
        slideUp: {
          from: { transform: 'translateY(30px)', opacity: '0' },
          to: { transform: 'translateY(0)', opacity: '1' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      boxShadow: {
        'blue-glow': '0 4px 24px rgba(0,200,232,0.25)',
        'blue-glow-lg': '0 8px 40px rgba(0,200,232,0.35)',
        'cyan-glow': '0 4px 24px rgba(0,200,232,0.25)',
        'cyan-glow-lg': '0 8px 40px rgba(0,200,232,0.35)',
        'card': '0 1px 4px rgba(45,55,72,0.06), 0 8px 24px rgba(45,55,72,0.05)',
        'card-hover': '0 4px 16px rgba(45,55,72,0.1), 0 20px 40px rgba(45,55,72,0.08)',
      },
    },
  },
  plugins: [],
}
