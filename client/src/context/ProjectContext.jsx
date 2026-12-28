import {missingDefaultWorks} from "../config/projectWorkDefaults";
import {completionFields} from "../config/workUpdates";
import {DEFAULT_PROJECT_WORKS,createDefaultWorkId} from "../config/defaultProjectWorks";
import {allowedProjectSection, isInsertProject, INSERT_WORK_TITLES, INSERT_DEFAULT_WORKS, visibleProjectWorks} from "../config/projectTypes";
import {can} from "../rights";
import { useAuth } from "./AuthContext";
import { useAdmin } from "./AdminContext";
import { eligible, isSuper } from "../assignment/assignment";
import {
  createContext,
  useContext,
  useState,
  useEffect,
} from "react";

import {
  collection,
  addDoc,
  runTransaction,
  serverTimestamp,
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
  projectId, projectType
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


    DEFAULT_WORK_STRUCTURE.filter(section => allowedProjectSection(projectType, section.category)).forEach(
      (
        section,
        categoryIndex
      ) => {

        (isInsertProject(projectType) ? INSERT_WORK_TITLES : section.works).forEach(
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

  const { currentUser } = useAuth();
  const { admins } = useAdmin();
  const actor = admins.find(a => a.id === currentUser?.id);
  const scope = isSuper(actor) ? "*" : (eligible(actor)||can(actor,"reports")) ? actor.id : "";
  const [feed, setFeed] = useState(null);
  const projects = scope && feed?.scope === scope ? feed.rows : [];
  const projectsReady = !scope || feed?.scope === scope;
  const projectsError = scope && feed?.scope === scope ? feed.error : "";
  useEffect(() => {
    if (!scope) return;
    const ref = collection(db,"projects");
    const source = scope === "*" ? ref : query(ref,where("assignedTo","==",scope));
    return onSnapshot(source, snap => setFeed({
      scope, rows:snap.docs.map(item=>({...item.data(),id:item.id})),error:""
    }), err => setFeed({scope,rows:[],error:err.message}));
  }, [scope]);

  /* ===================================================
     ADD PROJECT
  =================================================== */

  const addProject = async (
    project
  ) => {
    if (!can(actor,"projects","create")) return false;

    try {

      if (project.projectType && !["Die (HPDC)", "INSERTS"].includes(project.projectType)) {
        throw new Error("Invalid project type.");
      }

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

        ...(project.projectType ? {projectType: project.projectType} : {}),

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

      const target = !isSuper(actor)&&!can(actor,"projects","assign") ? actor.id : project.assignedTo || null;
      const projectCollection = collection(db, "projects");
      // Create the parent and every canonical document-ID work together.
      // A completed new project starts with all works completed.
      const ref=doc(projectCollection);
      const defaults=isInsertProject(projectData.projectType)?INSERT_DEFAULT_WORKS:DEFAULT_PROJECT_WORKS;
      const finished=projectData.status==="Completed";
      if(finished)projectData.progress=100;
      const seed = writer => {
        writer.set(ref,{...projectData,assignedTo:target,assignedBy:actor.id,assignedAt:serverTimestamp(),defaultWorksCreated:true});
        for(const [section,titles] of Object.entries(defaults)){
          for(const title of titles){
            const id=createDefaultWorkId(ref.id,section,title);
            writer.set(doc(db,"projectWorks",id),{projectId:ref.id,section,title,
              ...(finished?completionFields(true,serverTimestamp()):{checked:false,status:"Pending"}),
              remark:"",isCustom:false,createdAt:Date.now()});
          }
        }
      };
      if(isSuper(actor)){
        await runTransaction(db,async tx=>{
          const sender=await tx.get(doc(db,"admins",actor.id));
          if(!can(sender.data(),"projects","create")||(target!==actor.id&&target&&!can(sender.data(),"projects","assign")))throw Error("Access changed.");
          if(target){
            const recipient=target===actor.id?sender:await tx.get(doc(db,"admins",target));
            if(!eligible(recipient.data()))throw Error("Select an active admin with Projects permission or N/A.");
          }
          seed(tx);
        });
      }else{
        const batch=writeBatch(db);
        seed(batch);
        await batch.commit();
      }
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
    if (!can(actor,"projects","edit")) return false;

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

      if (project.projectType && !["Die (HPDC)", "INSERTS"].includes(project.projectType)) {
        throw new Error("Invalid project type.");
      }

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

        ...(project.projectType ? {projectType: project.projectType} : {}),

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

      const closeAll=updateData.status==="Completed";
      if(closeAll)updateData.progress=100;
      // Query by immutable Firestore parent ID; never update another WO with the same number.
      const candidates=closeAll?await getDocs(query(collection(db,"projectWorks"),where("projectId","==",String(project.id)))):null;
      await runTransaction(db,async tx=>{
        const who=(await tx.get(doc(db,"admins",actor.id))).data();
        const live=(await tx.get(projectRef)).data();
        if(!live||!can(who,"projects","edit")||(!isSuper(who)&&live.assignedTo!==actor.id))throw Error("Edit access changed.");
        let assignment={};
        if(Object.hasOwn(project,"previousOwner")){
          if((live.assignedTo||"")!==project.previousOwner)throw Error("Owner changed. Reopen project.");
          const next=project.assignedTo||null;
          if(next!==(live.assignedTo||null)){
            if(!can(who,"projects",next?"assign":"remove"))throw Error("Assignment access changed.");
            if(next&&!eligible((await tx.get(doc(db,"admins",next))).data()))throw Error("Admin unavailable.");
            assignment={assignedTo:next,assignedBy:actor.id,assignedAt:serverTimestamp()};
          }
        }
        const rows=closeAll?await Promise.all(candidates.docs.map(item=>tx.get(item.ref))):[];
        const activeIds=new Set(visibleProjectWorks(updateData.projectType||live.projectType,
          rows.filter(item=>item.exists()).map(item=>({...item.data(),id:item.id}))).map(item=>item.id));
        const pending=rows.filter(item=>item.exists()&&item.data().deleted!==true&&activeIds.has(item.id)&&
          item.data().projectId===String(project.id)&&item.data().checked!==true);
        // Legacy super-admin projects may not have the canonical default rows
        // until their register is opened. Seed missing slots during completion.
        const missing=closeAll&&isSuper(who)?missingDefaultWorks(String(project.id),
          updateData.projectType||live.projectType,rows.filter(item=>item.exists()).map(item=>({...item.data(),id:item.id}))):[];
        const checked=await Promise.all(missing.map(item=>tx.get(doc(db,"projectWorks",item.id))));
        if(pending.length+missing.length>499)throw Error("Too many works to complete in one save. Finish some work first.");
        tx.update(projectRef,{...updateData,...assignment});
        for(const item of pending)tx.update(item.ref,completionFields(true,serverTimestamp()));
        missing.forEach(({id,section,title},i)=>{
          const existing=checked[i];
          if(existing.exists()){
            if(existing.data().projectId===String(project.id)&&existing.data().deleted!==true&&existing.data().checked!==true)
              tx.update(existing.ref,completionFields(true,serverTimestamp()));
            return;
          }
          tx.set(doc(db,"projectWorks",id),{projectId:String(project.id),section,title,
            ...completionFields(true,serverTimestamp()),remark:"",isCustom:false,createdAt:Date.now()});
        });
      });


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
    if (!can(actor,"projects","delete")) return false;

    if (
      !window.confirm(
        "Move this project to Recycle Bin? You can restore it from Settings."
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

      if(!project)return false;
      await runTransaction(db,async tx=>{
        const ref=doc(db,"projects",String(id));
        const who=(await tx.get(doc(db,"admins",actor.id))).data();
        const live=(await tx.get(ref)).data();
        if(!live||!can(who,"projects","delete")||(!isSuper(who)&&live.assignedTo!==actor.id))throw Error("Delete access changed.");
        const trash = doc(db,"deletedProjects",String(id));
        const archived = await tx.get(trash);
        if (archived.exists()) throw Error("A recovery record already exists.");
        tx.set(trash,{project:live,deletedAt:serverTimestamp(),deletedBy:who.name || actor.id});
        tx.delete(ref);
      });

      // Keep projectWorks and their original IDs intact for recovery.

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
    if (!isSuper(actor)) return false;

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
    if (!isSuper(actor)) return false;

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
    if (!isSuper(actor)) return [];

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
            canonicalProjectId, currentProject.projectType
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

        projects, projectsReady, projectsError,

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