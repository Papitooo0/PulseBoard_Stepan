import React from "react";
import ReactDOM from "react-dom/client";
// Fonts are bundled with the app: the plant network must not depend on
// Google Fonts. latin-ext carries the Polish letters.
import "@fontsource/archivo/latin-400.css";
import "@fontsource/archivo/latin-500.css";
import "@fontsource/archivo/latin-600.css";
import "@fontsource/archivo/latin-ext-400.css";
import "@fontsource/archivo/latin-ext-500.css";
import "@fontsource/archivo/latin-ext-600.css";
import "@fontsource/archivo-narrow/latin-500.css";
import "@fontsource/archivo-narrow/latin-600.css";
import "@fontsource/archivo-narrow/latin-ext-500.css";
import "@fontsource/archivo-narrow/latin-ext-600.css";
import App from "./App.jsx";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
