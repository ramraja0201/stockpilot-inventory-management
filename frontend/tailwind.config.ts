import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    container: {
      center: true,
      padding: '1.5rem',
      screens: {
        '2xl': '1400px',
      },
    },
    extend: {
      fontFamily: {
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['Manrope', '"DM Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        // Editorial Retail Operations Palette
        ivory: {
          50: '#FDFCFA',
          100: '#F9F6F0',
          200: '#F3EEE4',
          300: '#E8E0D2',
          400: '#D8CEBC',
        },
        forest: {
          950: '#0E241C',
          900: '#163A2E',
          800: '#1E4C3C',
          700: '#27614D',
          100: '#E6EFEA',
          50: '#F2F6F3',
        },
        sage: {
          700: '#496356',
          600: '#5D7B6B',
          500: '#769283',
          200: '#D4DFD8',
          100: '#EBF0EC',
          50: '#F4F7F5',
        },
        terracotta: {
          700: '#A5451D',
          600: '#C95B2B',
          500: '#D96D3E',
          100: '#FBECE5',
          50: '#FDF5F1',
        },
        charcoal: {
          900: '#1E211D',
          800: '#2F332E',
          600: '#565A54',
          500: '#72766F',
          400: '#94978F',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      boxShadow: {
        editorial: '0 1px 2px 0 rgb(22 58 46 / 0.04)',
        'editorial-md': '0 6px 20px -6px rgb(22 58 46 / 0.09), 0 2px 6px -2px rgb(30 33 29 / 0.04)',
        receipt: '0 10px 30px -10px rgb(30 33 29 / 0.12), 0 2px 6px -2px rgb(30 33 29 / 0.05)',
      },
    },
  },
  plugins: [animate],
};

export default config;
