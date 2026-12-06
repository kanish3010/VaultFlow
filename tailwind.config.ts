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
        canvas: "#F8F9FA",
        surface: "#FFFFFF",
        subtle: "#F1F3F4",
        border: "#E8EAED",
        ink: {
          DEFAULT: "#202124",
          muted: "#5F6368",
          faint: "#80868B",
        },
        accent: {
          DEFAULT: "#1A73E8",
          soft: "#4285F4",
          tint: "#D2E3FC",
          pale: "#E8F0FE",
        },
      },
      borderRadius: {
        bento: "24px",
        pill: "9999px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(60, 64, 67, 0.06), 0 4px 16px rgba(60, 64, 67, 0.04)",
        soft: "0 2px 10px rgba(60, 64, 67, 0.08)",
      },
      fontFamily: {
        sans: [
          "var(--font-jakarta)",
          "Google Sans",
          "Roboto",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "system-ui",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};

export default config;
