import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import {useAuth} from "./AuthContext";

const TaskContext = createContext();

export const TaskProvider = ({ children }) => {
  const {currentUser}=useAuth();
  const storageKey=currentUser?.id==="Auto-ID"?"tasks":"tasks:"+currentUser?.id;
  const [tasks, setTasks] = useState(() => {
    const saved = localStorage.getItem(storageKey);
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem(
      storageKey,
      JSON.stringify(tasks)
    );
  }, [tasks,storageKey]);

  // ===========================
  // Add Task
  // ===========================
  const addTask = (task) => {
    setTasks((prev) => {
      // Duplicate ID असेल तर नवीन ID द्या
      const exists = prev.some(
        (t) => t.id === task.id
      );

      const newTask = exists
        ? {
            ...task,
            id:
              Date.now() +
              Math.floor(Math.random() * 10000),
          }
        : task;

      return [...prev, newTask];
    });
  };

  // ===========================
  // Update Only Selected Task
  // ===========================
  const updateTask = (updatedTask) => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === updatedTask.id
          ? {
              ...task,
              ...updatedTask,
            }
          : task
      )
    );
  };

  // ===========================
  // Delete Only Selected Task
  // ===========================
  const deleteTask = (id) => {
    if (!window.confirm("Delete this task?")) {
      return;
    }

    setTasks((prev) =>
      prev.filter((task) => task.id !== id)
    );
  };

  // Permanent project deletion: only remove tasks with this exact work order.
  const removeProjectTasks = projectId => {
    if (projectId == null || String(projectId).trim() === "") return;
    setTasks(prev=>prev.filter(task=>String(task.projectId)!==String(projectId)));
  };

  return (
    <TaskContext.Provider
      value={{
        tasks,
        addTask,
        updateTask,
        deleteTask,
        removeProjectTasks,
      }}
    >
      {children}
    </TaskContext.Provider>
  );
};

export const useTask = () => useContext(TaskContext);