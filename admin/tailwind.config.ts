import type { Config } from "tailwindcss";

// Same readability adjustments as the customer site: slightly larger small text,
// darker secondary greys, and a deeper brand orange that passes contrast checks
export default {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      fontSize: {
        xs: ["0.8125rem", { lineHeight: "1.25rem" }],
        sm: ["0.9375rem", { lineHeight: "1.5rem" }],
      },
      colors: {
        orange: { 500: "#ea580c", 600: "#c2410c", 700: "#9a3412", 800: "#7c2d12" },
        gray: { 400: "#6b7280", 500: "#4b5563" },
        slate: { 400: "#64748b", 500: "#475569" },
      },
    },
  },
  plugins: [],
} satisfies Config;
