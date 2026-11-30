/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#0F766E',
        'on-primary': '#FFFFFF',
        surface: '#F8F8F6',
        'surface-card': '#FFFFFF',
        'surface-column': '#F1F1EE',
        border: '#E5E5E0',
        'text-main': '#262A28',
        'text-muted': '#777B74',
        'progress-track': '#E9E9E4',
        'status-pending': '#797D76',
        'status-pending-soft': '#F1F1EE',
        'status-pending-text': '#555A53',
        'status-progress': '#0F766E',
        'status-progress-soft': '#EAF3EF',
        'status-progress-text': '#0F766E',
        'status-blocked': '#57534E',
        'status-blocked-soft': '#F5F5F4',
        'status-blocked-text': '#57534E',
        'status-help': '#4338CA',
        'status-help-soft': '#EEF2FF',
        'status-help-text': '#4338CA',
        'status-done': '#15803D',
        'status-done-soft': '#F0FDF4',
        'status-done-text': '#15803D',
        'alert-late': '#B91C1C',
        'alert-late-soft': '#FEF2F2',
        'alert-late-text': '#B91C1C',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '8px',
        control: '6px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(29, 43, 33, 0.05)',
      },
    },
  },
  plugins: [],
}
