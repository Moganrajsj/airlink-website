/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            colors: {
                primary: "#FACC15", // Airlink Bright Yellow (matches chat support logo)
                "primary-dark": "#EAB308",
                "primary-light": "#FDE047",
                secondary: "#0A192F", // Deep Blue
                "secondary-light": "#112240",
                accent: "#F3F4F6", // Light Grey
                dark: "#0F1724",
                background: "#FFFFFF",
                surface: "#F7F7F8",
            },
            fontFamily: {
                poppins: ["Poppins", "sans-serif"],
                inter: ["Inter", "sans-serif"],
            },
            borderRadius: {
                "2xl": "1.5rem",
            },
        },
    },
    plugins: [],
};
