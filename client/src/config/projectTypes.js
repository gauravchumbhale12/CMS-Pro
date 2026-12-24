export const INSERT_SECTIONS = ["Final Die Design Data", "2D DWG", "Electrodes", "Wirecut Data"];

export const INSERT_WORK_TITLES = ["FD INSERT", "MD INSERT"];
export const INSERT_DEFAULT_WORKS = Object.fromEntries(INSERT_SECTIONS.map(section => [section, INSERT_WORK_TITLES]));

const normalized = value => String(value ?? "").trim().toLowerCase();
export const isInsertProject = type => normalized(type) === "inserts";

// Recognize the existing legacy spelling used in ProjectContext.
export function insertSectionName(section) {
  const name = normalized(section);
  if (name === "electrods" || name === "electrode") return "Electrodes";
  if (name === "data") return "Final Die Design Data";
  if (name === "wirecut") return "Wirecut Data";
  return INSERT_SECTIONS.find(value => normalized(value) === name);
}

export const allowedProjectSection = (type, section) =>
  !isInsertProject(type) || Boolean(insertSectionName(section));

// Track the original default slot even if the display title was edited.
function isInsertDefault(work) {
  const slot = work.templateWorkId || work.id;
  if (String(slot ?? "").startsWith("default__")) {
    return INSERT_WORK_TITLES.some(title => String(slot).endsWith("__" + encodeURIComponent(normalized(title))));
  }
  return INSERT_WORK_TITLES.some(title => normalized(title) === normalized(work.title));
}

export function visibleProjectWorks(type, works) {
  if (!isInsertProject(type)) return works;
  return works.filter(work => allowedProjectSection(type, work.section) &&
    (work.isCustom === true || isInsertDefault(work)))
    .map(work => ({
      ...work,
      section: insertSectionName(work.section),
      // Standard labels are uppercase; preserve any user-edited title.
      title: work.isCustom === true ? work.title :
        INSERT_WORK_TITLES.find(title => normalized(title) === normalized(work.title)) || work.title
    }));
}

export const projectTypeLabel = type => type || "—";
