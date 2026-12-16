export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: {
    colors: {
      palay: { 50: '#f1f8f2', 100: '#dcefdf', 200: '#b9dfc0', 300: '#8bc799', 400: '#55a56b', 500: '#2f8450', 600: '#1f6a3f', 700: '#1a5634', 800: '#16452b', 900: '#0f3320', 950: '#0a2216' },
      gold: { 50: '#fdf8e8', 100: '#faefc4', 200: '#f5df8c', 300: '#efcb54', 400: '#e6b52c', 500: '#d49a1a', 600: '#b97a13', 700: '#945a13' },
      cream: '#faf7ef',
    },
    fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'], display: ['Fraunces', 'Georgia', 'serif'] },
  } },
  plugins: [],
}
