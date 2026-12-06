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
        canvas: "#EEF2F7",
        surface: "#EEF2F7",
        subtle: "#E6ECF4",
        border: "#DFE6F0",
        ink: {
          DEFAULT: "#202124",
          muted: "#5F6368",
          faint: "#80868B",
        },
        accent: {
          DEFAULT: "#1A73E8",
          soft: "#4285F4",
          tint: "#D2E3FC",
          pale: "#E3ECFA",
        },
      },
      borderRadius: {
        bento: "26px",
        pill: "9999px",
      },
      boxShadow: {
        card: "7px 7px 16px #CFD8E3, -7px -7px 16px #FFFFFF",
        soft: "4px 4px 10px #CFD8E3, -4px -4px 10px #FFFFFF",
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
