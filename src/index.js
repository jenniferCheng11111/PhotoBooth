import React from "react";
import ReactDOM from "react-dom/client";
import "./App.css";   // make sure Tailwind and your font styles are loaded
import App from "./App";

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
