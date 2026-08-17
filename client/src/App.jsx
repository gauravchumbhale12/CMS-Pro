import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

// ==========================================
// PAGES
// ==========================================

import Login from "./pages/Login/Login";
import Dashboard from "./pages/Dashboard/Dashboard";
import Projects from "./pages/Projects/Projects";
import ProjectSheet from "./pages/ProjectSheet/ProjectSheet";
import Tasks from "./pages/Tasks/Tasks";
import Reports from "./pages/Reports/Reports";
import CADAnalysis from "./pages/CADAnalysis/CADAnalysis";
import Admins from "./pages/Admins/Admins";
import Settings from "./pages/Settings/Settings";

// ==========================================
// AUTH
// ==========================================

import { useAuth } from "./context/AuthContext";


// ==========================================
// PROTECTED ROUTE
// ==========================================

function ProtectedRoute({
  children,
  superAdminOnly = false,
}) {

  const { currentUser } = useAuth();


  // ----------------------------------------
  // USER NOT LOGGED IN
  // ----------------------------------------

  if (!currentUser) {

    return (
      <Navigate
        to="/"
        replace
      />
    );

  }


  // ----------------------------------------
  // SUPER ADMIN ONLY
  // ----------------------------------------

  if (
    superAdminOnly &&
    currentUser.role !== "Super Admin"
  ) {

    return (
      <Navigate
        to="/dashboard"
        replace
      />
    );

  }


  return children;
}


// ==========================================
// APP
// ==========================================

function App() {

  return (

    <BrowserRouter>

      <Routes>


        {/* ==================================
            LOGIN
        ================================== */}

        <Route
          path="/"
          element={
            <Login />
          }
        />


        {/* ==================================
            DASHBOARD
        ================================== */}

        <Route
          path="/dashboard"
          element={

            <ProtectedRoute>

              <Dashboard />

            </ProtectedRoute>

          }
        />


        {/* ==================================
            PROJECTS
        ================================== */}

        <Route
          path="/projects"
          element={

            <ProtectedRoute>

              <Projects />

            </ProtectedRoute>

          }
        />


        {/* ==================================
            PROJECT SHEET
        ================================== */}

        <Route
          path="/project-sheet/:id"
          element={

            <ProtectedRoute>

              <ProjectSheet />

            </ProtectedRoute>

          }
        />


        {/* ==================================
            TASKS
        ================================== */}

        <Route
          path="/tasks"
          element={

            <ProtectedRoute>

              <Tasks />

            </ProtectedRoute>

          }
        />


        {/* ==================================
            REPORTS
        ================================== */}

        <Route
          path="/reports"
          element={

            <ProtectedRoute>

              <Reports />

            </ProtectedRoute>

          }
        />


        {/* ==================================
            CAD ANALYSIS
        ================================== */}

        <Route
          path="/cad-analysis"
          element={

            <ProtectedRoute>

              <CADAnalysis />

            </ProtectedRoute>

          }
        />


        {/* ==================================
            ADMINS
            SUPER ADMIN ONLY
        ================================== */}

        <Route
          path="/admins"
          element={

            <ProtectedRoute
              superAdminOnly={true}
            >

              <Admins />

            </ProtectedRoute>

          }
        />


        {/* ==================================
            SETTINGS
            SUPER ADMIN ONLY
        ================================== */}

        <Route
          path="/settings"
          element={

            <ProtectedRoute
              superAdminOnly={true}
            >

              <Settings />

            </ProtectedRoute>

          }
        />


        {/* ==================================
            INVALID ROUTE
        ================================== */}

        <Route
          path="*"
          element={
            <Navigate
              to="/"
              replace
            />
          }
        />

      </Routes>

    </BrowserRouter>

  );
}


export default App;