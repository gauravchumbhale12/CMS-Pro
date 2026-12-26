import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import "react-calendar/dist/Calendar.css";
import { AuthProvider } from "./context/AuthContext";
import SecureERP from "./SecureERP";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider><SecureERP/></AuthProvider>
  </React.StrictMode>
);
