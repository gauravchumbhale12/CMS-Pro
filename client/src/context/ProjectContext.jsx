import {
  createContext,
  useContext,
  useState,
  useEffect,
} from "react";

import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  where,
  getDocs,
  writeBatch,
} from "firebase/firestore";

import { db } from "../firebase/firebase";

const ProjectContext = createContext();


/* =====================================================
   DEFAULT WORK STRUCTURE
===================================================== */

export const DEFAULT_WORK_STRUCTURE = [

  {
    category: "FINAL DIE DESIGN DATA",

    works: [
      "received",
    ],
  },


  {
    category: "mould base data",

    works: [
      "RFQ DATA",
      "RM ORDER DATA",
      "FINAL MFG DATA",
    ],
  },


  {
    category: "Bom",

    works: [
      "DONE",
    ],
  },


  {
    category: "cylinders",

    works: [
      "DONE",
    ],
  },


  {
    category: "2d dwg",

    works: [
      "fd insert",
      "md insert",
      "side cores",
      "loose pice",
      "core pins",
      "2d dwg",
      "spacer 2d dwg",
    ],
  },


  {
    category: "p20 parts",

    works: [
      "2d drawing",
    ],
  },


  {
    category: "h13 parts",

    works: [
      "2d drawing",
    ],
  },


  {
    category: "coupler order",

    works: [
      "2d drawing",
    ],
  },


  {
    category: "cooling item",

    works: [
      "2d drawing",
    ],
  },


  {
    category: "ejector pins",

    works: [
      "sizeing order",
    ],
  },


  {
    category: "allen bolts",

    works: [
      "sizing orders",
      "springs",
    ],
  },


  {
    category: "electrods",

    works: [
      "fd insert",
      "md insert",
      "side cores",
      "loose inserts",
      "ejector pins",
      "core pins",
    ],
  },


  {
    category: "WIRECUT DATA",

    works: [
      "fd insert",
      "md insert",
      "side core",
      "loose inserts",
    ],
  },


  {
    category: "NAME PLATE",

    works: [
      "order",
    ],
  },

];


/* =====================================================
   CREATE DEFAULT WORKS
===================================================== */

const createDefaultWorks = async (
  projectId
) => {

  try {

    if (
      projectId === undefined ||
      projectId === null ||
      projectId === ""
    ) {

      throw new Error(
        "Project ID is missing."
      );

    }


    const batch =
      writeBatch(db);


    let totalWorks = 0;


    DEFAULT_WORK_STRUCTURE.forEach(
      (
        section,
        categoryIndex
      ) => {

        section.works.forEach(
          (
            workName,
            workIndex
          ) => {

            const workRef =
              doc(
                collection(
                  db,
                  "projectWorks"
                )
              );


            batch.set(
              workRef,
              {

                projectId:
                  projectId,

                category:
                  section.category,

                title:
                  workName,

                description:
                  "",

                checked:
                  false,

                remark:
                  "",

                categoryOrder:
                  categoryIndex,

                workOrder:
                  workIndex,

                isDefaultWork:
                  true,

                createdAt:
                  Date.now(),

              }
            );


            totalWorks++;

          }
        );

      }
    );


    await batch.commit();


    console.log(
      "================================"
    );

    console.log(
      "DEFAULT WORKS CREATED"
    );

    console.log(
      "Project ID:",
      projectId
    );

    console.log(
      "Total Works:",
      totalWorks
    );

    console.log(
      "================================"
    );


    return true;

  } catch (err) {

    console.error(
      "❌ Default Works Creation Failed:",
      err
    );


    return false;
  }
};


/* =====================================================
   MIGRATE OLD WORKS
===================================================== */

const migrateOldWorks = async (
  works,
  projectId
) => {

  try {

    if (!works.length) {
      return false;
    }


    const batch =
      writeBatch(db);


    works.forEach(
      (work) => {

        batch.update(
          doc(
            db,
            "projectWorks",
            work.id
          ),
          {

            projectId:
              projectId,

          }
        );

      }
    );


    await batch.commit();


    console.log(
      "✅ Old Works Project ID Migrated"
    );


    return true;

  } catch (err) {

    console.error(
      "❌ Work Migration Failed:",
      err
    );


    return false;
  }
};


/* =====================================================
   PROJECT PROVIDER
===================================================== */

export const ProjectProvider = ({
  children,
}) => {

  const [
    projects,
    setProjects,
  ] = useState([]);


  /* ===================================================
     REALTIME PROJECTS
  =================================================== */

  useEffect(() => {

    const projectsRef =
      collection(
        db,
        "projects"
      );


    const unsubscribe =
      onSnapshot(

        projectsRef,

        (snapshot) => {

          const list =
            snapshot.docs.map(
              (item) => ({

                id:
                  item.id,

                ...item.data(),

              })
            );


          setProjects(
            list
          );


          console.log(
            "Projects Loaded:",
            list
          );

        },

        (error) => {

          console.error(
            "Realtime Projects Error:",
            error
          );

        }

      );


    return () => {

      unsubscribe();

    };

  }, []);


  /* ===================================================
     ADD PROJECT
  =================================================== */

  const addProject = async (
    project
  ) => {

    try {

      const projectData = {

        projectId:
          Number(
            project.projectId ||
            project.id ||
            0
          ),

        name:
          project.name ||
          "",

        client:
          project.client ||
          "",

        status:
          project.status ||
          "Pending",

        priority:
          project.priority ||
          "Medium",

        progress:
          Number(
            project.progress ||
            0
          ),

        start:
          project.start ||
          "",

        end:
          project.end ||
          "",

        createdAt:
          Date.now(),

      };


      console.log(
        "Adding Project:",
        projectData
      );


      /* -----------------------------------------------
         ADD PROJECT
      ------------------------------------------------ */

      const projectRef =
        await addDoc(
          collection(
            db,
            "projects"
          ),
          projectData
        );


      console.log(
        "✅ Project Added Successfully"
      );


      /* -----------------------------------------------
         CREATE DEFAULT WORKS
      ------------------------------------------------ */

      const worksCreated =
        await createDefaultWorks(
          projectData.projectId
        );

      if (!worksCreated) {
        throw new Error(
          "Default works could not be created."
        );
      }

      console.log(
        "✅ Default Works Added"
      );


      /* -----------------------------------------------
         MARK DEFAULT WORKS CREATED
      ------------------------------------------------ */

      await updateDoc(
        projectRef,
        {
          defaultWorksCreated: true,
        }
      );


      return true;

    } catch (err) {

      console.error(
        "❌ Project Add Failed:",
        err
      );


      alert(
        "Project Add Failed\n\n" +

        "Code: " +

        (
          err?.code ||
          "unknown"
        ) +

        "\n\n" +

        "Message: " +

        (
          err?.message ||
          "Unknown Firebase error"
        )
      );


      return false;
    }
  };


  /* ===================================================
     UPDATE PROJECT
  =================================================== */

  const updateProject = async (
    project
  ) => {

    try {

      /* -----------------------------------------------
         CHECK PROJECT
      ------------------------------------------------ */

      if (!project) {

        throw new Error(
          "Project data is missing."
        );

      }


      /* -----------------------------------------------
         CHECK FIREBASE DOCUMENT ID
      ------------------------------------------------ */

      if (!project.id) {

        throw new Error(
          "Firebase document ID is missing."
        );

      }


      console.log(
        "================================"
      );

      console.log(
        "UPDATE PROJECT START"
      );

      console.log(
        "Firebase Document ID:",
        project.id
      );

      console.log(
        "Received Project:",
        project
      );


      /* -----------------------------------------------
         FIREBASE DOCUMENT
      ------------------------------------------------ */

      const projectRef =
        doc(
          db,
          "projects",
          String(
            project.id
          )
        );


      /* -----------------------------------------------
         UPDATE DATA
      ------------------------------------------------ */

      const updateData = {

        projectId:
          Number(
            project.projectId ||
            0
          ),

        name:
          project.name ||
          "",

        client:
          project.client ||
          "",

        status:
          project.status ||
          "Pending",

        start:
          project.start ||
          "",

        end:
          project.end ||
          "",

      };


      /* -----------------------------------------------
         PRIORITY
      ------------------------------------------------ */

      if (
        project.priority !==
          undefined &&

        project.priority !==
          null &&

        project.priority !==
          ""
      ) {

        updateData.priority =
          project.priority;

      }


      /* -----------------------------------------------
         PROGRESS
      ------------------------------------------------ */

      if (
        project.progress !==
          undefined &&

        project.progress !==
          null &&

        project.progress !==
          ""
      ) {

        updateData.progress =
          Number(
            project.progress
          );

      }


      console.log(
        "Update Data:",
        updateData
      );


      /* -----------------------------------------------
         UPDATE FIREBASE
      ------------------------------------------------ */

      await updateDoc(
        projectRef,
        updateData
      );


      console.log(
        "✅ PROJECT UPDATED SUCCESSFULLY"
      );

      console.log(
        "================================"
      );


      return true;

    } catch (err) {

      console.error(
        "================================"
      );

      console.error(
        "❌ PROJECT UPDATE FAILED"
      );

      console.error(
        "Error Code:",
        err?.code
      );

      console.error(
        "Error Message:",
        err?.message
      );

      console.error(
        "Full Error:",
        err
      );

      console.error(
        "================================"
      );


      alert(
        "Project Update Failed\n\n" +

        "Code: " +

        (
          err?.code ||
          "unknown"
        ) +

        "\n\n" +

        "Message: " +

        (
          err?.message ||
          "Unknown Firebase error"
        )
      );


      return false;
    }
  };


  /* ===================================================
     DELETE PROJECT
  =================================================== */

  const deleteProject = async (
    id
  ) => {

    if (
      !window.confirm(
        "Delete Project?"
      )
    ) {

      return false;

    }


    try {

      if (!id) {

        throw new Error(
          "Project ID is missing."
        );

      }


      /* -----------------------------------------------
         FIND PROJECT
      ------------------------------------------------ */

      const project =
        projects.find(
          (item) =>
            String(
              item.id
            ) ===
            String(id)
        );


      /* -----------------------------------------------
         DELETE PROJECT
      ------------------------------------------------ */

      await deleteDoc(
        doc(
          db,
          "projects",
          String(id)
        )
      );


      /* -----------------------------------------------
         DELETE PROJECT WORKS
      ------------------------------------------------ */

      if (project) {

        const projectId =
          project.projectId;


        const q =
          query(
            collection(
              db,
              "projectWorks"
            ),

            where(
              "projectId",
              "==",
              projectId
            )
          );


        const snapshot =
          await getDocs(q);


        if (
          !snapshot.empty
        ) {

          const batch =
            writeBatch(db);


          snapshot.docs.forEach(
            (workDoc) => {

              batch.delete(
                workDoc.ref
              );

            }
          );


          await batch.commit();

        }

      }


      console.log(
        "✅ Project Deleted Successfully"
      );


      return true;

    } catch (err) {

      console.error(
        "❌ Project Delete Failed:",
        err
      );


      alert(
        "Project Delete Failed\n\n" +

        "Code: " +

        (
          err?.code ||
          "unknown"
        ) +

        "\n\n" +

        "Message: " +

        (
          err?.message ||
          "Unknown Firebase error"
        )
      );


      return false;
    }
  };


  /* ===================================================
     ADD WORK
  =================================================== */

  const addWork = async (
    projectId,
    work
  ) => {

    try {

      if (
        projectId ===
          undefined ||
        projectId ===
          null ||
        projectId ===
          ""
      ) {

        throw new Error(
          "Project ID is missing."
        );

      }


      const workData = {

        projectId:
          projectId,

        category:
          work?.category ||
          "General",

        title:
          work?.title ||
          "",

        description:
          work?.description ||
          "",

        checked:
          work?.checked ||
          false,

        remark:
          work?.remark ||
          "",

        isDefaultWork:
          false,

        createdAt:
          Date.now(),

      };


      console.log(
        "Adding Work:",
        workData
      );


      await addDoc(
        collection(
          db,
          "projectWorks"
        ),

        workData
      );


      console.log(
        "✅ Work Added Successfully"
      );


      return true;

    } catch (err) {

      console.error(
        "❌ Work Add Failed:",
        err
      );


      alert(
        "Work Add Failed\n\n" +
        (
          err?.message ||
          "Unknown Firebase error"
        )
      );


      return false;
    }
  };


  /* ===================================================
     DELETE INDIVIDUAL WORK
  =================================================== */

  const deleteWork = async (
    workId
  ) => {

    try {

      if (!workId) {

        throw new Error(
          "Work ID is missing."
        );

      }


      await deleteDoc(
        doc(
          db,
          "projectWorks",
          String(workId)
        )
      );


      console.log(
        "✅ Work Deleted Successfully"
      );


      return true;

    } catch (err) {

      console.error(
        "❌ Work Delete Failed:",
        err
      );


      alert(
        "Work Delete Failed\n\n" +

        "Code: " +

        (
          err?.code ||
          "unknown"
        ) +

        "\n\n" +

        "Message: " +

        (
          err?.message ||
          "Unknown Firebase error"
        )
      );


      return false;
    }
  };


  /* ===================================================
     GET WORKS
  =================================================== */

  const getWorks = async (
    projectId
  ) => {

    try {

      if (
        projectId === undefined ||
        projectId === null ||
        projectId === ""
      ) {
        return [];
      }


      console.log(
        "================================"
      );

      console.log(
        "GET WORKS"
      );

      console.log(
        "Received Project Reference:",
        projectId
      );


      /* =================================================
         IMPORTANT FIX
         The Work Register may send either:

         1. Firebase document ID
         2. Numeric projectId

         We first find the actual project and then always
         use its numeric projectId for projectWorks.
      ================================================= */

      let currentProject =
        projects.find(
          (item) =>
            String(item.id) ===
            String(projectId)
        );


      /* -----------------------------------------------
         If not found by Firebase document ID,
         try numeric projectId in current state.
      ------------------------------------------------ */

      if (!currentProject) {

        currentProject =
          projects.find(
            (item) =>
              String(item.projectId) ===
              String(projectId)
          );

      }


      /* -----------------------------------------------
         If still not found, fetch from Firebase.
      ------------------------------------------------ */

      if (!currentProject) {

        try {

          const numericProjectId =
            Number(projectId);


          if (
            !Number.isNaN(
              numericProjectId
            )
          ) {

            const projectQuery =
              query(
                collection(
                  db,
                  "projects"
                ),

                where(
                  "projectId",
                  "==",
                  numericProjectId
                )
              );


            const projectSnapshot =
              await getDocs(
                projectQuery
              );


            if (
              !projectSnapshot.empty
            ) {

              currentProject = {

                id:
                  projectSnapshot
                    .docs[0].id,

                ...projectSnapshot
                  .docs[0].data(),

              };

            }

          }

        } catch (projectError) {

          console.error(
            "Project Lookup Failed:",
            projectError
          );

        }

      }


      /* -----------------------------------------------
         FINAL / CANONICAL PROJECT ID
      ------------------------------------------------ */

      let canonicalProjectId;

      if (
        currentProject &&
        currentProject.projectId !==
          undefined &&
        currentProject.projectId !==
          null
      ) {

        canonicalProjectId =
          Number(
            currentProject.projectId
          );

      } else {

        canonicalProjectId =
          Number(projectId);

      }


      if (
        Number.isNaN(
          canonicalProjectId
        )
      ) {

        console.error(
          "Invalid Project ID:",
          projectId
        );

        return [];

      }


      console.log(
        "Canonical Project ID:",
        canonicalProjectId
      );


      /* =================================================
         LOAD WORKS
      ================================================= */

      const loadWorks = async (
        value
      ) => {

        const q =
          query(
            collection(
              db,
              "projectWorks"
            ),

            where(
              "projectId",
              "==",
              value
            )
          );


        const snapshot =
          await getDocs(q);


        return snapshot.docs.map(
          (item) => ({

            id:
              item.id,

            ...item.data(),

          })
        );

      };


      /* -----------------------------------------------
         FIRST: numeric projectId
      ------------------------------------------------ */

      let list =
        await loadWorks(
          canonicalProjectId
        );


      /* -----------------------------------------------
         SECOND: old string projectId
      ------------------------------------------------ */

      if (
        list.length === 0
      ) {

        const oldList =
          await loadWorks(
            String(
              canonicalProjectId
            )
          );


        if (
          oldList.length > 0
        ) {

          console.log(
            "Old string Project ID works found."
          );


          await migrateOldWorks(
            oldList,
            canonicalProjectId
          );


          list =
            await loadWorks(
              canonicalProjectId
            );

        }

      }


      /* =================================================
         CREATE DEFAULT WORKS IF MISSING
      ================================================= */

      if (
        list.length === 0 &&
        currentProject
      ) {

        console.log(
          "No works found. Creating default works:",
          canonicalProjectId
        );


        const created =
          await createDefaultWorks(
            canonicalProjectId
          );


        if (
          !created
        ) {

          throw new Error(
            "Default works creation failed. Check Firestore rules."
          );

        }


        /* -----------------------------------------------
           Mark project only after successful creation
        ------------------------------------------------ */

        if (
          currentProject.id
        ) {

          await updateDoc(
            doc(
              db,
              "projects",
              String(
                currentProject.id
              )
            ),
            {
              defaultWorksCreated: true,
            }
          );

        }


        /* -----------------------------------------------
           Reload newly created works
        ------------------------------------------------ */

        list =
          await loadWorks(
            canonicalProjectId
          );

      }


      /* =================================================
         SORT WORKS
      ================================================= */

      list.sort(
        (a, b) => {

          const categoryA =
            a.categoryOrder ??
            999;


          const categoryB =
            b.categoryOrder ??
            999;


          if (
            categoryA !==
            categoryB
          ) {

            return (
              categoryA -
              categoryB
            );

          }


          const workA =
            a.workOrder ??
            999;


          const workB =
            b.workOrder ??
            999;


          return (
            workA -
            workB
          );

        }
      );


      console.log(
        "Works Loaded:",
        list
      );


      console.log(
        "================================"
      );


      return list;

    } catch (err) {

      console.error(
        "❌ Get Works Failed:",
        err
      );


      alert(
        "Work Loading Failed\\n\\n" +
        (
          err?.message ||
          "Unknown Firebase error"
        )
      );


      return [];

    }

  };


  /* ===================================================
     PROVIDER
  =================================================== */

  return (

    <ProjectContext.Provider
      value={{

        projects,

        addProject,

        updateProject,

        deleteProject,

        addWork,

        deleteWork,

        getWorks,

        DEFAULT_WORK_STRUCTURE,

      }}
    >

      {children}

    </ProjectContext.Provider>

  );

};


/* =====================================================
   USE PROJECT
===================================================== */

export const useProject = () =>
  useContext(
    ProjectContext
  );