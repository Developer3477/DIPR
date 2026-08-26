/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        dipr: {
          bg: "#070a14",
          card: "#10152b",
          border: "#1e2a52",
          accent: "#6c5ce7",
          accent2: "#00d2ff",
          neon: "#a29bfe",
          success: "#00ff88",
          warning: "#ffcc02",
          danger: "#ff4757"
        }
      },
      fontFamily: {
        mono: ["JetBrains Mono", "monospace"],
        sans: ["Space Grotesk", "Inter", "sans-serif"]
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'glow': 'glow 2s ease-in-out infinite alternate'
      },
      keyframes: {
        glow: {
          '0%': { boxShadow: '0 0 20px rgba(108, 92, 231, 0.3)' },
          '100%': { boxShadow: '0 0 40px rgba(108, 92, 231, 0.6)' }
        }
      }
    },
  },
  plugins: [],
}
