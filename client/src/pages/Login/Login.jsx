
import "./Login.css";
import { useState } from "react";
import { Navigate } from "react-router-dom";

import {
  FaEnvelope,
  FaLock,
  FaEye,
  FaEyeSlash,
} from "react-icons/fa";

// COMPANY LOGO
import logo from "../../assets/logo-icon.png";

import { useAuth } from "../../context/AuthContext";


function Login() {
  const { login,currentUser,authError } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error,setError]=useState("");
  const [showPassword, setShowPassword] = useState(false);

  // ==========================================
  // LOGIN FUNCTION
  // ==========================================

  const handleLogin = async () => {
    if(loading)return;
    if(!email.trim()||!password){setError("Please enter your Login ID and password.");return}
    setLoading(true);setError("");
    try{await login(email,password);setPassword("")}
    catch(err){
      setError(err?.code==="auth/too-many-requests"?"Too many attempts. Please try again later.":"Unable to sign in. Check your login ID, password and internet connection.");
    }finally{setLoading(false)}
  };
  if(currentUser)return <Navigate to="/dashboard" replace/>;

  // ==========================================
  // LOGIN PAGE
  // ==========================================

  return (
    <div className="login-page">

      <div className="login-overlay">

        <div className="login-card">

          {/* =========================
              COMPANY LOGO
          ========================= */}

          <div className="login-logo">

            <img
              src={logo}
              alt="OM-SAI"
            />

            <h2>OM-SAI</h2>

            <p>Moulds & Plastics</p>

          </div>

          {/* SUBTITLE */}

          <p className="login-subtitle">
            Company Management System
          </p>

          {/* EMAIL */}

          <div className="input-group">

            <FaEnvelope className="input-icon" />

            <input
              type="text"
              placeholder="Login ID or Email"
              autoComplete="off"
              value={email}
              onChange={(e) =>
                setEmail(e.target.value)
              }
            />

          </div>

          {/* PASSWORD */}

          <div className="input-group">

            <FaLock className="input-icon" />

            <input
              type={
                showPassword
                  ? "text"
                  : "password"
              }
              placeholder="Password"
              autoComplete="off"
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleLogin();
                }
              }}
            />

            <span
              className="eye-icon"
              onClick={() =>
                setShowPassword(!showPassword)
              }
            >
              {showPassword ? (
                <FaEyeSlash />
              ) : (
                <FaEye />
              )}
            </span>

          </div>

          {/* LOGIN OPTIONS */}

          <div className="login-options">

            <label></label>

            <span className="secure">
              Secure Login
            </span>

          </div>

          {/* LOGIN BUTTON */}

          <button
            className="login-btn"
            onClick={handleLogin}
            disabled={loading}
          >
            {loading
              ? "Signing In..."
              : "Login"}
          </button>

          {(error||authError)&&<p role="alert" style={{color:"#ef9898",marginTop:12}}>{error||authError}</p>}

          {/* FOOTER */}

          <div className="login-footer">
            © 2026
            <br />
          </div>

        </div>

      </div>

    </div>
  );
}

export default Login;
