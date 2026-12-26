import App from "./App";


import { AdminProvider } from "./context/AdminContext";
import { useAuth } from "./context/AuthContext";
import { TemplateProvider } from "./context/TemplateContext";
import { ProjectProvider } from "./context/ProjectContext";
import { ProjectWorkProvider } from "./context/ProjectWorkContext";
import { SubWorkProvider } from "./context/SubWorkContext";
import { TaskProvider } from "./context/TaskContext";
import { NotificationProvider } from "./context/NotificationContext";
import { ThemeProvider } from "./context/ThemeContext";

export default function SecureERP(){
  const {currentUser}=useAuth();
  // Unmount every business provider at logout or denied access, so no
  // unauthenticated Firebase listeners or stale in-memory project data remain.
  if(!currentUser)return <App/>;
  return <AdminProvider key={currentUser.authUid}>
    <TemplateProvider>
      <ProjectProvider>
        <ProjectWorkProvider>
          <SubWorkProvider>
            <TaskProvider>
              <NotificationProvider>
                <ThemeProvider><App/></ThemeProvider>
              </NotificationProvider>
            </TaskProvider>
          </SubWorkProvider>
        </ProjectWorkProvider>
      </ProjectProvider>
    </TemplateProvider>
  </AdminProvider>;
}

