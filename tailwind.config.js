/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {

      // Sanskaraa Brand Colors
      colors: {
        royalRed: "#171717",
        gold: "#F47D84",
        goldDark: "#DA5F68",
        goldLight: "#FFE5E6",
        darkBg: "#171717",
        offWhite: "#FFF2F2",
        stone: "#5E5555",
        orange: {
          50: "#FFF7F5",
          100: "#FFE5E6",
          200: "#FFD1D4",
          300: "#FFB9BF",
          400: "#FF9DA5",
          500: "#F47D84",
          600: "#E66B74",
          700: "#CC525E",
          800: "#A9424D",
          900: "#71313B",
        },
      },

      // Brand Fonts
      fontFamily: {
        heading: ["DM Serif Display", "Georgia", "serif"],
        serif: ["DM Serif Display", "Georgia", "serif"],
        body: ["Inter", "sans-serif"],
      },

      backgroundImage: {
        "sanskaraa-pattern":
          "url('https://i.ibb.co/P6VZxGq/gold-pattern.png')",
        "gradient-royal":
          "linear-gradient(135deg, #fbd9db, #ffe6e2)",
      },

      boxShadow: {
        gold: "0 4px 15px rgba(244,125,132,0.25)",
        royal: "0 2px 10px rgba(23,23,23,0.12)",
      },

      animation: {
        "gold-glow": "goldGlow 1.6s infinite alternate ease-in-out",
      },

      keyframes: {
        goldGlow: {
          "0%": { textShadow: "0 0 5px rgba(232,200,113,0.5)" },
          "100%": { textShadow: "0 0 14px rgba(232,200,113,1)" },
        },
      },
    },
  },
  plugins: [
    function ({ addUtilities }) {
      addUtilities({
        ".hide-scrollbar": {
          "-ms-overflow-style": "none",
          "scrollbar-width": "none",
        },
        ".hide-scrollbar::-webkit-scrollbar": {
          display: "none",
        },
      });
    },
  ],
};
