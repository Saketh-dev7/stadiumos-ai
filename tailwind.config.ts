import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/app/**/*.{ts,tsx}", "./src/components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ops: {
          950: "#0B1220",
          900: "#101A2C",
          800: "#121B2E",
          700: "#1B2740",
          600: "#23324A",
          300: "#AEB9CF",
          200: "#C7D0E3",
          100: "#E7ECF5",
        },
        signal: {
          amber: "#F5A524",
          green: "#3DD68C",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
        data: ["var(--font-data)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
