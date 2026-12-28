import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: "#F5F1EA",
        paper: "#ECE5D8",
        ink: "#141210",
        muted: "#6B645B",
        terracotta: {
          DEFAULT: "#C2502E",
          dark: "#9E3E21",
          light: "#E8C2B3",
        },
      },
      fontFamily: {
        display: ['"Fraunces Variable"', "Georgia", "serif"],
        sans: ['"Inter Tight Variable"', "system-ui", "sans-serif"],
      },
      borderRadius: {
        none: "0",
        sm: "2px",
        DEFAULT: "3px",
        md: "4px",
      },
      letterSpacing: {
        label: "0.18em",
      },
      maxWidth: {
        page: "1440px",
      },
    },
  },
  plugins: [],
};

export default config;
