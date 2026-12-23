import type { Config } from 'tailwindcss'
import forms from '@tailwindcss/forms'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#FDFDFB',
        'obsidian-panel': 'rgba(255, 255, 255, 0.94)',
        'obsidian-card': '#F5F4EF',
        'obsidian-border': '#E6E3DA',
        'amber-accent': '#2563EB',
        'amber-deep': '#1D4ED8',
        'amber-tint': '#EDF3FF',
        'ink-light': '#171717',
        'ink-muted': '#79786F',
        'status-ok': '#15803D',
        'status-warn': '#B45309',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
      fontSize: {
        'title-lg': ['18px', { lineHeight: '24px', fontWeight: '600' }],
        'title-md': ['15px', { lineHeight: '22px', fontWeight: '600' }],
        'body-md': ['14px', { lineHeight: '20px', fontWeight: '400' }],
        'body-sm': ['13px', { lineHeight: '18px', fontWeight: '400' }],
        'label-md': ['13px', { lineHeight: '18px', fontWeight: '500' }],
        'mono-sm': ['12px', { lineHeight: '16px', fontWeight: '500' }],
      },
    },
  },
  plugins: [forms],
} satisfies Config
