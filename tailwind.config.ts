import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f0f7ff", 100: "#e0eefe", 200: "#bbd9fd", 300: "#7eb8fb",
          400: "#3a92f6", 500: "#1874e9", 600: "#0c5ac4", 700: "#0a489e",
          800: "#0c3d80", 900: "#0f3467",
        },
      },
    },
  },
  plugins: [],
};
export default config;
