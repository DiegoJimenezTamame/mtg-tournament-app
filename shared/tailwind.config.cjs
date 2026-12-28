/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
  	extend: {
  		borderRadius: {
  			'2xl': 'var(--radius-panel)',
  			xl: 'var(--radius)',
  			lg: 'var(--radius)',
  			md: 'var(--radius-small)',
  			sm: 'var(--radius-small)'
  		},
  		colors: {
			action: { DEFAULT: 'rgb(var(--action) / <alpha-value>)', on: 'rgb(var(--action-on) / <alpha-value>)' },
			pick: { DEFAULT: 'rgb(var(--pick) / <alpha-value>)', text: 'rgb(var(--pick-text) / <alpha-value>)' },
			good: 'rgb(var(--good) / <alpha-value>)',
			bad: 'rgb(var(--bad) / <alpha-value>)',
			header: { DEFAULT: 'rgb(var(--header) / <alpha-value>)', on: 'rgb(var(--header-on) / <alpha-value>)' },
			field: { DEFAULT: 'rgb(var(--field) / <alpha-value>)', on: 'rgb(var(--field-on) / <alpha-value>)', muted: 'rgb(var(--field-muted) / <alpha-value>)' },
			tag: { DEFAULT: 'rgb(var(--tag) / <alpha-value>)', on: 'rgb(var(--tag-on) / <alpha-value>)' },
  			background: 'rgb(var(--background) / <alpha-value>)',
  			foreground: 'rgb(var(--text) / <alpha-value>)',
  			card: {
  				DEFAULT: 'rgb(var(--surface) / <alpha-value>)',
  				foreground: 'rgb(var(--text) / <alpha-value>)'
  			},
  			popover: {
  				DEFAULT: 'rgb(var(--raised) / <alpha-value>)',
  				foreground: 'rgb(var(--text) / <alpha-value>)'
  			},
  			primary: {
  				DEFAULT: 'rgb(var(--action) / <alpha-value>)',
  				foreground: 'rgb(var(--action-on) / <alpha-value>)'
  			},
  			secondary: {
  				DEFAULT: 'rgb(var(--raised) / <alpha-value>)',
  				foreground: 'rgb(var(--text) / <alpha-value>)'
  			},
  			muted: {
  				DEFAULT: 'rgb(var(--raised) / <alpha-value>)',
  				foreground: 'rgb(var(--muted) / <alpha-value>)'
  			},
  			accent: {
  				DEFAULT: 'rgb(var(--line) / <alpha-value>)',
  				foreground: 'rgb(var(--text) / <alpha-value>)'
  			},
  			destructive: {
  				DEFAULT: 'rgb(var(--bad) / <alpha-value>)',
  				foreground: 'rgb(var(--background) / <alpha-value>)'
  			},
  			border: 'rgb(var(--line) / <alpha-value>)',
  			input: 'rgb(var(--line) / <alpha-value>)',
  			ring: 'rgb(var(--action) / <alpha-value>)',
  			chart: {
  				'1': 'rgb(var(--action) / <alpha-value>)',
  				'2': 'rgb(var(--good) / <alpha-value>)',
  				'3': 'rgb(var(--pick) / <alpha-value>)',
  				'4': 'rgb(var(--header) / <alpha-value>)',
  				'5': 'rgb(var(--bad) / <alpha-value>)'
  			},
  			sidebar: {
  				DEFAULT: 'rgb(var(--sidebar-background) / <alpha-value>)',
  				foreground: 'rgb(var(--sidebar-foreground) / <alpha-value>)',
  				primary: 'rgb(var(--sidebar-primary) / <alpha-value>)',
  				'primary-foreground': 'rgb(var(--sidebar-primary-foreground) / <alpha-value>)',
  				accent: 'rgb(var(--sidebar-accent) / <alpha-value>)',
  				'accent-foreground': 'rgb(var(--sidebar-accent-foreground) / <alpha-value>)',
  				border: 'rgb(var(--sidebar-border) / <alpha-value>)',
  				ring: 'rgb(var(--sidebar-ring) / <alpha-value>)'
  			}
  		},
  		fontFamily: {
  			body: ['var(--font-body)'],
  			display: ['var(--font-display)'],
  			name: ['var(--font-name)'],
  			mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace']
  		},
  		keyframes: {
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
}
