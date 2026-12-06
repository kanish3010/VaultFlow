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
        canvas: "#F3F3F1",
        surface: "#FFFFFF",
        subtle: "#F7F7F5",
        border: "#EAEAE7",
        ink: {
          DEFAULT: "#141414",
          muted: "#7E7E7C",
          faint: "#A6A6A3",
        },
        accent: {
          DEFAULT: "#DD5B3E",
          soft: "#E98A74",
          tint: "#F4BFB2",
          pale: "#FBECE8",
        },
      },
      borderRadius: {
        bento: "24px",
        pill: "9999px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(20, 20, 20, 0.03), 0 8px 24px rgba(20, 20, 20, 0.03)",
        soft: "0 4px 14px rgba(20, 20, 20, 0.05)",
      },
      fontFamily: {
        sans: [
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "system-ui",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};

export default config;
