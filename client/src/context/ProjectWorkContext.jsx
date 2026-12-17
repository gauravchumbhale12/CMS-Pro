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
  getDocs,
  where,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  setDoc,
} from "firebase/firestore";

import { db } from "../firebase/firebase";

const ProjectWorkContext = createContext();

/* =====================================================
   DEFAULT PROJECT WORKS
===================================================== */

const DEFAULT_PROJECT_WORKS = {
  "Final Die Design Data": [
    "received",
  ],

  "Mould Base Data": [
    "RFQ DATA",
    "RM ORDER DATA",
    "FINAL MFG DATA",
  ],

  "BOM": [
    "DONE",
  ],

  "Cylinders": [
    "DONE",
  ],

  "2D DWG": [
    "fd insert",
    "md insert",
    "side cores",
    "loose pice",
  ],

  "Core Pins": [
    "2d dwg",
    "spacer 2d dwg",
  ],

  "P20 Parts": [
    "2d drawing",
  ],

  "H13 Parts": [
    "2d drawing",
  ],

  "Coupler Order": [
    "2d drawing",
  ],

  "Cooling Item": [
    "2d drawing",
  ],

  "Ejector Pins": [
    "sizeing order",
  ],

  "Allen Bolts": [
    "sizing orders",
    "springs",
  ],

  "Electrodes": [
    "fd insert",
    "md insert",
    "side cores",
    "loose inserts",
    "ejector pins",
    "core pins",
  ],

  "Wirecut Data": [
    "fd insert",
    "md insert",
    "side core",
    "loose inserts",
  ],

  "Name Plates": [
    "order",
  ],
};


/* =====================================================
   PROVIDER
===================================================== */

  const createDefaultWorkId = (
    projectId,
    section,
    title
  ) => {

    const projectKey =
      encodeURIComponent(
        String(projectId)
          .trim()
      );

    const sectionKey =
      encodeURIComponent(
        String(section)
          .trim()
          .toLowerCase()
      );

    const titleKey =
      encodeURIComponent(
        String(title)
          .trim()
          .toLowerCase()
      );

    return (
      `default__${projectKey}__${sectionKey}__${titleKey}`
    );

  };

  const ensureDefaultWorks = async (
    projectId
  ) => {

    if (
      projectId === undefined ||
      projectId === null ||
      String(projectId).trim() === ""
    ) {
      return;
    }

    try {

      /* -----------------------------------------------
         SUPPORT STRING + NUMBER PROJECT ID
      ------------------------------------------------ */

      const projectIds = [
        projectId,
      ];

      const numericProjectId =
        Number(projectId);

      if (
        Number.isFinite(
          numericProjectId
        ) &&
        String(
          numericProjectId
        ) ===
          String(projectId)
      ) {

        if (
          !projectIds.some(
            (value) =>
              String(value) ===
              String(
                numericProjectId
              )
          )
        ) {

          projectIds.push(
            numericProjectId
          );

        }

      }


      /* -----------------------------------------------
         LOAD EXISTING WORKS
         
         We check BOTH string and number
         project IDs so old Firebase data
         also doesn't get duplicated.
      ------------------------------------------------ */

      const existing = [];

      for (
        const value of projectIds
      ) {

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

        snapshot.docs.forEach(
          (item) => {

            existing.push({
              id: item.id,
              ...item.data(),
            });

          }
        );

      }


      /* -----------------------------------------------
         CREATE EXISTING WORK KEY SET
      ------------------------------------------------ */

      const existingKeys =
        new Set();

      existing.forEach(
        (item) => {

          const section =
            String(
              item.section || ""
            )
              .trim()
              .toLowerCase();

          const title =
            String(
              item.title || ""
            )
              .trim()
              .toLowerCase();

          const key =
            `${section}::${title}`;

          existingKeys.add(
            key
          );

        }
      );


      /* -----------------------------------------------
         CREATE DEFAULT WORKS
         
         IMPORTANT:
         setDoc() + fixed document ID
         replaces addDoc() here.
         
         Same work can never create
         another Firebase document.
      ------------------------------------------------ */

      for (
        const [
          section,
          titles,
        ] of Object.entries(
          DEFAULT_PROJECT_WORKS
        )
      ) {

        for (
          const title of titles
        ) {

          const sectionKey =
            String(section)
              .trim()
              .toLowerCase();

          const titleKey =
            String(title)
              .trim()
              .toLowerCase();

          const existingKey =
            `${sectionKey}::${titleKey}`;


          /* -------------------------------------------
             OLD / EXISTING WORK FOUND
          ------------------------------------------- */

          if (
            existingKeys.has(
              existingKey
            )
          ) {

            continue;

          }


          /* -------------------------------------------
             FIXED DOCUMENT ID
          ------------------------------------------- */

          const defaultWorkId =
            createDefaultWorkId(
              projectId,
              section,
              title
            );


          const workRef =
            doc(
              db,
              "projectWorks",
              defaultWorkId
            );


          /* -------------------------------------------
             CREATE ONLY ONCE
          ------------------------------------------- */

          await setDoc(
            workRef,
            {

              projectId:

                projectId,

              section:

                section,

              title:

                title,

              status:

                "Pending",

              remark:

                "",

              checked:

                false,

              isCustom:

                false,

              createdAt:

                Date.now(),

            },
            {
              merge: false,
            }
          );


          /* -------------------------------------------
             ADD TO LOCAL CHECK SET
             
             This prevents duplicate creation
             during the same function execution.
          ------------------------------------------- */

          existingKeys.add(
            existingKey
          );

        }

      }

    } catch (error) {

      console.error(
        "Default project works creation failed:",
        error
      );

      throw error;

    }

  };

export function ProjectWorkProvider({ children }) {

  const [works, setWorks] = useState([]);


  /* ===================================================
     FIREBASE REALTIME LISTENER
  =================================================== */

  useEffect(() => {

    const q = query(
      collection(db, "projectWorks"),
      orderBy("createdAt", "asc")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {

        const data = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        setWorks(data);

      },
      (error) => {

        console.error(
          "Project Works Listener Error:",
          error
        );

      }
    );

    return () => unsubscribe();

  }, []);


  /* ===================================================
     ADD WORK
     
     IMPORTANT:
     This is for MANUAL/CUSTOM works.
     User can still add custom work normally.
  =================================================== */

  const addWork = async (work) => {

    if (!work) {
      return;
    }

    await addDoc(
      collection(db, "projectWorks"),
      {

        projectId: work.projectId,

        section: work.section,

        title: work.title,

        status: "Pending",

        remark: "",

        checked: false,

        isCustom:
          work.isCustom || false,

        createdAt: Date.now(),

      }
    );

  };


  /* ===================================================
     UPDATE WORK
  =================================================== */

  const updateWork = async (
    id,
    data
  ) => {

    if (!id) {
      return;
    }

    await updateDoc(
      doc(
        db,
        "projectWorks",
        id
      ),
      data
    );

  };


  /* ===================================================
     UPDATE STATUS
  =================================================== */

  const updateStatus = async (
    id,
    status
  ) => {

    if (!id) {
      return;
    }

    await updateDoc(
      doc(
        db,
        "projectWorks",
        id
      ),
      {
        status,
      }
    );

  };


  /* ===================================================
     UPDATE REMARK
  =================================================== */

  const updateRemark = async (
    id,
    remark
  ) => {

    if (!id) {
      return;
    }

    await updateDoc(
      doc(
        db,
        "projectWorks",
        id
      ),
      {
        remark,
      }
    );

  };


  /* ===================================================
     CHECKBOX / COMPLETE
  =================================================== */

  const toggleWork = async (
    work
  ) => {

    if (!work?.id) {
      return;
    }

    const nextChecked =
      !work.checked;

    await updateDoc(
      doc(
        db,
        "projectWorks",
        work.id
      ),
      {

        checked:
          nextChecked,

        status:
          nextChecked
            ? "Completed"
            : "Pending",

      }
    );

  };


  /* ===================================================
     DELETE WORK
  =================================================== */

  const deleteWork = async (
    id
  ) => {

    if (!id) {
      return;
    }

    const confirmed =
      window.confirm(
        "Delete Work?"
      );

    if (!confirmed) {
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


  /* ===================================================
     CREATE SAFE FIREBASE DOCUMENT ID
     
     IMPORTANT:
     Same project + same section + same title
     will ALWAYS generate the same document ID.

     Therefore refresh / repeated function calls
     cannot create duplicate default works.
  =================================================== */




  /* ===================================================
     ENSURE DEFAULT WORKS

     THIS IS THE MAIN FIX
  =================================================== */




  /* ===================================================
     GET PROJECT WORKS
  =================================================== */

  const getProjectWorks = (
    projectId
  ) => {

    return works.filter(
      (item) =>
        String(
          item.projectId
        ) ===
        String(projectId)
    );

  };


  /* ===================================================
     GET SECTION WORKS
  =================================================== */

  const getSectionWorks = (
    projectId,
    section
  ) => {

    return works.filter(
      (item) =>

        String(
          item.projectId
        ) ===
        String(projectId)

        &&

        item.section ===
        section
    );

  };


  /* ===================================================
     CONTEXT VALUE
  =================================================== */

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

        ensureDefaultWorks,

        getProjectWorks,

        getSectionWorks,

      }}
    >

      {children}

    </ProjectWorkContext.Provider>

  );

}


/* =====================================================
   HOOK
===================================================== */

export const useProjectWork = () =>
  useContext(
    ProjectWorkContext
  );