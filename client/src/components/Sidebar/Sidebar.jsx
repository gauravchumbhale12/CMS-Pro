
import "./Sidebar.css";

import { NavLink } from "react-router-dom";
import { FaUsersCog } from "react-icons/fa";

import { useAuth } from "../../context/AuthContext";
import { FEATURES } from "../../config/features";

// COMPANY LOGO

import logo from "../../assets/logo-icon.png";

function Sidebar() {

  const { currentUser } = useAuth();

  if (!currentUser) return null;

  // ==========================================
  // USER PERMISSIONS
  // ==========================================

  const permissions =
    currentUser.role === "Super Admin"
      ? {
          dashboard: true,
          projects: true,
          tasks: true,
          reports: true,
          cadAnalysis: true,
          admins: true,
          settings: true,
        }
      : currentUser.permissions || {
          dashboard: true,
          cadAnalysis: true,
        };

  return (

    <aside className="sidebar">

      {/* ==================================
          COMPANY BRANDING
      ================================== */}

      <div className="sidebar-logo">

        <img
          src={logo}
          alt="OM SAI MOULDS & PLASTICS PVT. LTD."
        />

        <h2>OM SAI</h2>

        <h3>MOULDS &amp; PLASTICS</h3>

        <h4>PVT. LTD.</h4>

        <p>Company Management System</p>

      </div>

      <div className="sidebar-divider" />

      {/* ==================================
          NAVIGATION
      ================================== */}

      <nav>

        {/* DASHBOARD */}

        {permissions.dashboard && (

          <NavLink
            to="/dashboard"
            className="menu"
          >

            <span className="menu-icon">
              🏠
            </span>

            <span>Dashboard</span>

          </NavLink>

        )}

        {/* PROJECTS */}

        {permissions.projects && (

          <NavLink
            to="/projects"
            className="menu"
          >

            <span className="menu-icon">
              📁
            </span>

            <span>Projects</span>

          </NavLink>

        )}

        {/* TASKS */}

        {permissions.tasks && (

          <NavLink
            to="/tasks"
            className="menu"
          >

            <span className="menu-icon">
              ✅
            </span>

            <span>Tasks</span>

          </NavLink>

        )}

        {/* REPORTS */}

        {permissions.reports && (

          <NavLink
            to="/reports"
            className="menu"
          >

            <span className="menu-icon">
              📊
            </span>

            <span>Reports</span>

          </NavLink>

        )}

        {/* ==================================
            CAD ANALYSIS - FEATURE FLAG
        ================================== */}

        {FEATURES.CAD_ANALYSIS &&
          permissions.cadAnalysis && (

            <NavLink
              to="/cad-analysis"
              className="menu"
            >

              <span className="menu-icon">
                📐
              </span>

              <span>CAD Analysis</span>

            </NavLink>

          )}

        {/* ADMINS */}

        {permissions.admins && (

          <NavLink
            to="/admins"
            className="menu"
          >

            <span className="menu-icon">
              <FaUsersCog />
            </span>

            <span>Admins</span>

          </NavLink>

        )}

        {/* SETTINGS */}

        {permissions.settings && (

          <NavLink
            to="/settings"
            className="menu"
          >

            <span className="menu-icon">
              ⚙️
            </span>

            <span>Settings</span>

          </NavLink>

        )}

      </nav>

    </aside>

  );

}

export default Sidebar;
