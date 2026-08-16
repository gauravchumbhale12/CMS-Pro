import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";

import { db } from "../firebase/firebase";

const ProjectWorkContext = createContext();

export function ProjectWorkProvider({ children }) {

  const [works, setWorks] = useState([]);

  // ==========================
  // Realtime Works
  // ==========================

  useEffect(() => {

    const q = query(
      collection(db, "projectWorks"),
      orderBy("createdAt", "asc")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {

        const data = snapshot.docs.map(
          (doc) => ({
            id: doc.id,
            ...doc.data(),
          })
        );

        setWorks(data);

      }
    );

    return () => unsubscribe();

  }, []);

  // ==========================
  // Add Work
  // ==========================

  const addWork = async (work) => {

    await addDoc(
      collection(db, "projectWorks"),
      {

        projectId: work.projectId,

        section: work.section,

        title: work.title,

        description:
          work.description || "",

        status: "Pending",

        remark: "",

        checked: false,

        isCustom:
          work.isCustom || false,

        createdAt: Date.now(),

      }
    );

  };

  // ==========================
  // Update Work
  // ==========================

  const updateWork = async (
    id,
    data
  ) => {

    await updateDoc(
      doc(db, "projectWorks", id),
      data
    );

  };

  // ==========================
  // Update Status
  // ==========================

  const updateStatus = async (
    id,
    status
  ) => {

    await updateDoc(
      doc(db, "projectWorks", id),
      {
        status,
        checked:
          status === "Completed",
      }
    );

  };

  // ==========================
  // Update Remark
  // ==========================

  const updateRemark = async (
    id,
    remark
  ) => {

    await updateDoc(
      doc(db, "projectWorks", id),
      {
        remark,
      }
    );

  };

  // ==========================
  // Toggle Checkbox
  // ==========================

  const toggleWork = async (
    work
  ) => {

    const newChecked =
      !work.checked;

    await updateDoc(
      doc(
        db,
        "projectWorks",
        work.id
      ),
      {

        checked: newChecked,

        status: newChecked
          ? "Completed"
          : "Pending",

      }
    );

  };

  // ==========================
  // Delete Work
  // ==========================

  const deleteWork = async (
    id
  ) => {

    if (
      !window.confirm(
        "Delete Work?"
      )
    ) {
      return;
    }

    await deleteDoc(
      doc(
        db,
        "projectWorks",
        id
      )
    );

  };

  // ==========================
  // Project Wise Works
  // ==========================

  const getProjectWorks = (
    projectId
  ) => {

    return works.filter(
      (item) =>
        item.projectId ===
        projectId
    );

  };

  // ==========================
  // Section Wise Works
  // ==========================

  const getSectionWorks = (
    projectId,
    section
  ) => {

    return works.filter(
      (item) =>

        item.projectId ===
          projectId &&

        item.section ===
          section
    );

  };

  // ==========================
  // Section Progress
  // ==========================

  const getSectionProgress = (
    projectId,
    section
  ) => {

    const sectionWorks =
      getSectionWorks(
        projectId,
        section
      );

    const total =
      sectionWorks.length;

    const completed =
      sectionWorks.filter(
        (work) =>
          work.status ===
            "Completed" ||
          work.checked === true
      ).length;

    const progress =
      total === 0
        ? 0
        : Math.round(
            (completed / total) *
              100
          );

    let status =
      "Pending";

    if (total === 0) {

      status = "Pending";

    } else if (
      completed === total
    ) {

      status = "Completed";

    } else if (
      sectionWorks.some(
        (work) =>
          work.status ===
          "Running"
      )
    ) {

      status = "Running";

    } else {

      status = "Pending";

    }

    return {
      total,
      completed,
      progress,
      status,
    };

  };

  // ==========================
  // Project Progress
  // ==========================

  const getProjectProgress = (
    projectId
  ) => {

    const projectWorks =
      getProjectWorks(
        projectId
      );

    const total =
      projectWorks.length;

    const completed =
      projectWorks.filter(
        (work) =>
          work.status ===
            "Completed" ||
          work.checked === true
      ).length;

    const progress =
      total === 0
        ? 0
        : Math.round(
            (completed / total) *
              100
          );

    let status =
      "Pending";

    if (total === 0) {

      status = "Pending";

    } else if (
      completed === total
    ) {

      status = "Completed";

    } else if (
      projectWorks.some(
        (work) =>
          work.status ===
          "Running"
      )
    ) {

      status = "Running";

    } else {

      status = "Pending";

    }

    return {
      total,
      completed,
      progress,
      status,
    };

  };

  // ==========================
  // Provider
  // ==========================

  return (

    <ProjectWorkContext.Provider
      value={{

        works,

        addWork,

        updateWork,

        updateStatus,

        updateRemark,

        deleteWork,

        toggleWork,

        getProjectWorks,

        getSectionWorks,

        getSectionProgress,

        getProjectProgress,

      }}
    >

      {children}

    </ProjectWorkContext.Provider>

  );

}

export const useProjectWork = () =>
  useContext(ProjectWorkContext);