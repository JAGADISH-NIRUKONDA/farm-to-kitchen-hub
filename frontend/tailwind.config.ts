import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        forest: {
          50: "#F0FDF4",
          100: "#DCFCE7",
          200: "#BBF7D0",
          600: "#166534",
          700: "#15803D",
          800: "#166534",
          900: "#14532D",
          950: "#0B2E19",
        },
        harvest: {
          50: "#FFFBEB",
          100: "#FEF3C7",
          400: "#FBBF24",
          500: "#F59E0B",
          600: "#D97706",
          700: "#B45309",
        },
        cream: "#FAF9F6",
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Telugu"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glass: "0 8px 32px rgba(20, 83, 45, 0.08)",
        card: "0 4px 20px -2px rgba(20, 83, 45, 0.07)",
      },
    },
  },
  plugins: [],
};
export default config;
