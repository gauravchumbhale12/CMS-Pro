
import { lazy, Suspense } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import Login from "./pages/Login/Login";
import { useAuth } from "./context/AuthContext";

// ==========================================
// LAZY LOADING
// ==========================================

const Dashboard = lazy(
  () => import("./pages/Dashboard/Dashboard")
);

const Projects = lazy(
  () => import("./pages/Projects/Projects")
);

const ProjectSheet = lazy(
  () => import("./pages/ProjectSheet/ProjectSheet")
);

const Tasks = lazy(
  () => import("./pages/Tasks/Tasks")
);

const Reports = lazy(
  () => import("./pages/Reports/Reports")
);

const Admins = lazy(
  () => import("./pages/Admins/Admins")
);

const Settings = lazy(
  () => import("./pages/Settings/Settings")
);

// ==========================================
// OPTIONAL CAD MODULE
// ==========================================

const CADAnalysis =
  import.meta.env.VITE_CAD_ANALYSIS === "true"
    ? lazy(() => import("./pages/CADAnalysis/CADAnalysis"))
    : null;

// ==========================================
// PROTECTED ROUTE
// ==========================================

function ProtectedRoute({
  children,
  superAdminOnly = false,
}) {
  const { currentUser } = useAuth();

  if (!currentUser) {
    return <Navigate to="/" replace />;
  }

  if (
    superAdminOnly &&
    currentUser.role !== "Super Admin"
  ) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

// ==========================================
// APP
// ==========================================

function App() {
  return (
    <BrowserRouter>

      <Suspense
        fallback={
          <div role="status" style={{ padding: 24 }}>
            Loading...
          </div>
        }
      >

        <Routes>

          {/* LOGIN */}

          <Route
            path="/"
            element={<Login />}
          />

          {/* DASHBOARD */}

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          {/* PROJECTS */}

          <Route
            path="/projects"
            element={
              <ProtectedRoute>
                <Projects />
              </ProtectedRoute>
            }
          />

          {/* PROJECT SHEET */}

          <Route
            path="/project-sheet/:id"
            element={
              <ProtectedRoute>
                <ProjectSheet />
              </ProtectedRoute>
            }
          />

          {/* TASKS */}

          <Route
            path="/tasks"
            element={
              <ProtectedRoute>
                <Tasks />
              </ProtectedRoute>
            }
          />

          {/* REPORTS */}

          <Route
            path="/reports"
            element={
              <ProtectedRoute>
                <Reports />
              </ProtectedRoute>
            }
          />

          {/* CAD ANALYSIS - OPTIONAL MODULE */}

          <Route
            path="/cad-analysis"
            element={
              <ProtectedRoute>
                {CADAnalysis ? (
                  <CADAnalysis />
                ) : (
                  <Navigate
                    to="/dashboard"
                    replace
                  />
                )}
              </ProtectedRoute>
            }
          />

          {/* ADMINS */}

          <Route
            path="/admins"
            element={
              <ProtectedRoute superAdminOnly={true}>
                <Admins />
              </ProtectedRoute>
            }
          />

          {/* SETTINGS */}

          <Route
            path="/settings"
            element={
              <ProtectedRoute superAdminOnly={true}>
                <Settings />
              </ProtectedRoute>
            }
          />

          {/* INVALID ROUTE */}

          <Route
            path="*"
            element={
              <Navigate to="/" replace />
            }
          />

        </Routes>

      </Suspense>

    </BrowserRouter>
  );
}

export default App;
