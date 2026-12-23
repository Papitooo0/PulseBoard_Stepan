/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Stepan corporate palette, sampled from stepan.com's own stylesheet.
        // Use sparingly: logo, active tab, primary "+ Dodaj problem" button.
        brand: {
          50: "#fdf1ee",
          100: "#fbdfd7",
          200: "#f6b8ab",
          300: "#f19182",
          400: "#ec6b50",
          500: "#e8482e",
          600: "#c93a22",
          700: "#a52e1a",
          800: "#812513",
          900: "#5c1a0c"
        },
        accent: {
          50: "#e8f1f8",
          100: "#c7e0ef",
          200: "#8fc1df",
          300: "#57a2cf",
          400: "#1f83bf",
          500: "#0067ac",
          600: "#005990",
          700: "#004572",
          800: "#00304f",
          900: "#001c2e"
        },
        // UI accent (active tab, primary button, required marks, logo on light
        // background). Defined as CSS variables in src/styles.css (:root) so
        // the accent colour is changed in one place.
        primary: {
          DEFAULT: "rgb(var(--primary) / <alpha-value>)",
          hover: "rgb(var(--primary-hover) / <alpha-value>)"
        },
        logo: "rgb(var(--logo) / <alpha-value>)",
        // Office view: white page, tiles separated by 2px gaps.
        canvas: "#ffffff",
        ink: "#1c1b33",
        soft: "#5f5e78",
        line: "#d9d9e4",
        mast: { DEFAULT: "#231f5c", soft: "#c3c0ea" }, // navy header, section tiles
        head: "#e4e3f4", // day headers, area names, table headers
        tile: "#f1f1f6", // neutral tiles
        control: { DEFAULT: "#eeeef4", hover: "#e0e0ec" }, // quiet buttons and fields
        // Problem states in the office view. A tile is filled with its state.
        state: {
          new: "#c4161c",
          progress: "#f9b200",
          ok: "#2b8a57",
          "ok-ink": "#1f7345",
          "ok-soft": "#cfe8d9",
          "ok-today": "#a9d8bd",
          late: "#ffd0e4",
          "late-ink": "#7d0f49"
        },
        // TV mode palette. Values come from CSS variables defined by the
        // .tv-theme-dark / .tv-theme-light classes in src/styles.css; the theme
        // is chosen with the URL parameter ?mode=tv&theme=light (default dark).
        tv: {
          bg: "var(--tv-bg)",
          panel: "var(--tv-panel)",
          line: "var(--tv-line)",
          "line-strong": "var(--tv-line-strong)",
          head: "var(--tv-head)",
          today: "var(--tv-today)",
          text: "var(--tv-text)",
          "text-2": "var(--tv-text-2)",
          muted: "var(--tv-muted)",
          "muted-2": "var(--tv-muted-2)",
          "chip-bg": "var(--tv-chip-bg)",
          "chip-border": "var(--tv-chip-border)",
          "chip-text": "var(--tv-chip-text)",
          "overdue-bg": "var(--tv-overdue-bg)",
          "overdue-border": "var(--tv-overdue-border)",
          "overdue-accent": "var(--tv-overdue-accent)",
          "overdue-text": "var(--tv-overdue-text)",
          "overdue-label": "var(--tv-overdue-label)",
          logo: "var(--tv-logo)"
        },
        // Status scales used by the TV mode and by messages.
        success: {
          50: "#eafaf0",
          100: "#c8f0d9",
          200: "#93e0b3",
          300: "#5fd08d",
          400: "#3dc072",
          500: "#28a745",
          600: "#1f8737",
          700: "#176529",
          800: "#0f431c",
          900: "#08210e"
        },
        warning: {
          50: "#fff9e6",
          100: "#fff0bf",
          200: "#ffe180",
          300: "#ffd240",
          400: "#ffc107",
          500: "#e6ad00",
          600: "#b38600",
          700: "#806000",
          800: "#4d3a00",
          900: "#261d00"
        },
        danger: {
          50: "#fdecee",
          100: "#fbd0d4",
          200: "#f4a3ab",
          300: "#ec7681",
          400: "#e44957",
          500: "#dc3545",
          600: "#b82a38",
          700: "#8f2029",
          800: "#66171d",
          900: "#3d0d11"
        },
        overdue: {
          50: "#fceaf3",
          100: "#fad0e3",
          200: "#f29dc7",
          300: "#ea6aab",
          400: "#ea559a",
          500: "#e83e8c",
          600: "#c22b73",
          700: "#962058",
          800: "#69163d",
          900: "#3d0c22"
        }
      },
      fontFamily: {
        sans: ["Archivo", "'Segoe UI'", "Arial", "sans-serif"],
        tight: ["'Archivo Narrow'", "'Segoe UI'", "Arial", "sans-serif"]
      }
    }
  },
  plugins: []
};
