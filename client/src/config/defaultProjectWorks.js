export const DEFAULT_PROJECT_WORKS = {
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

export const createDefaultWorkId = (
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
