import {can} from "../rights";
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase/firebase";

export const isSuper = user => user?.status === "Active" && user.role === "Super Admin";
export const eligible = user => isSuper(user) ||
  (user?.status === "Active" && user.permissions?.projects === true);

export function ownerName(id, admins) {
  if (!id) return "Unassigned";
  const a = admins.find(u => u.id === id);
  if (!a) return "Unavailable · " + id;
  const duplicate = admins.some(b => b.id !== id && b.name === a.name);
  return (a.name || id) + (duplicate ? " · " + id.slice(-6) : "") +
    (eligible(a) ? "" : a.status === "Active" ? " (Projects off)" : " (Inactive)");
}

// Read every affected record before writing. Reject an obsolete selection on retry.
export async function assignProjects(actor, selection, target) {
  const right=target?"assign":"remove";
  if (!can(actor,"projects",right) || !actor.id) throw Error("Assignment unavailable.");
  if (!selection.size || selection.size > 100) throw Error("Choose 1 to 100 projects per save.");
  const expected = [...selection];
  return runTransaction(db, async tx => {
    const readAdmin = async id => (await tx.get(doc(db,"admins",id))).data();
    const me = await readAdmin(actor.id);
    if (!can(me,"projects",right)) throw Error("Access changed.");
    if (target && !eligible(target === actor.id ? me : await readAdmin(target))) {
      throw Error("Select an active admin with Projects permission.");
    }
    const docs = await Promise.all(expected.map(([id]) => tx.get(doc(db,"projects",id))));
    docs.forEach((snap,i) => {
      if (!snap.exists() || (!isSuper(me)&&snap.data().assignedTo!==actor.id) || (snap.data().assignedTo || "") !== expected[i][1]) {
        throw Error("A selected project changed. Close and select again.");
      }
    });
    let count = 0;
    for (const snap of docs) {
      if ((snap.data().assignedTo || "") === target) continue;
      tx.update(snap.ref, {
        assignedTo: target || null, assignedBy: actor.id, assignedAt: serverTimestamp()
      });
      count++;
    }
    return count;
  });
}
