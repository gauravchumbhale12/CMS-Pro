// Completion dates are stored as Firestore server timestamps; old records may
// legitimately have no completion date. Do not infer one from creation dates.
export const completionFields = (done, timestamp) => ({
  checked: done,
  status: done ? "Completed" : "Pending",
  completedAt: done ? timestamp : null
});
export const completionLabel = value => {
  if (value == null) return "—";
  const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  if (!Number.isFinite(date.getTime())) return "—";
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone:"Asia/Kolkata", day:"2-digit", month:"short", year:"numeric",
    hour:"2-digit", minute:"2-digit", second:"2-digit", hour12:true
  }).formatToParts(date);
  const p = Object.fromEntries(parts.map(({type,value})=>[type,value]));
  return p.day+" "+p.month+" "+p.year+", "+p.hour+":"+p.minute+":"+p.second+" "+p.dayPeriod.toUpperCase();
};
const natural = new Intl.Collator("en-IN",{sensitivity:"base",numeric:true});
export const customerOrder = (a,b) => {
  const x=String(a.client??"").trim(), y=String(b.client??"").trim();
  return (!x&&y?1:x&&!y?-1:natural.compare(x,y)) ||
    natural.compare(String(a.projectId??""),String(b.projectId??"")) ||
    natural.compare(String(a.name??""),String(b.name??"")) ||
    natural.compare(String(a.id??""),String(b.id??""));
};
