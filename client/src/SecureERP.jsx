import App from "./App";


import { AdminProvider } from "./context/AdminContext";
import { useAuth } from "./context/AuthContext";
import { ProjectProvider } from "./context/ProjectContext";
import { ProjectWorkProvider } from "./context/ProjectWorkContext";
import { TaskProvider } from "./context/TaskContext";
import { NotificationProvider } from "./context/NotificationContext";
import { ThemeProvider } from "./context/ThemeContext";

export default function SecureERP(){
  const {currentUser}=useAuth();
  // Unmount every business provider at logout or denied access, so no
  // unauthenticated Firebase listeners or stale in-memory project data remain.
  if(!currentUser)return <App/>;
  return <AdminProvider key={currentUser.authUid}>
      <ProjectProvider>
        <ProjectWorkProvider>
            <TaskProvider>
              <NotificationProvider>
                <ThemeProvider><App/></ThemeProvider>
              </NotificationProvider>
            </TaskProvider>
        </ProjectWorkProvider>
      </ProjectProvider>
  </AdminProvider>;
}

