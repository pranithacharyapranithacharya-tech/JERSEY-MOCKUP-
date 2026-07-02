/**
 * MOCKUP CONFIG
 * -------------
 * This file is the single source of truth for the gallery and the editor.
 * Add a new mockup by adding a new object to MOCKUPS — nothing else needs
 * to change.
 *
 * slot.type:
 *   "design" -> a Smart Object layer. The visitor uploads an image and it
 *               replaces that Smart Object's contents (scaled to cover it,
 *               like CSS background-size: cover).
 *   "color"  -> a Solid Color Fill layer. The visitor picks a color and
 *               that fill layer is recolored.
 *
 * slot.path is the layer's location inside the PSD, written as
 * "Group > Subgroup > Layer Name" (this matches exactly what you'd see in
 * Photopea/Photoshop's Layers panel).
 */

const MOCKUPS = [
  {
    id: "hanging-rex",
    name: "Hanging Jersey — Rex Creations",
    description: "Jersey on a hanger, front and back, with sleeve panels and a collar accent.",
    psd: "mockups/hanging_by_rex_creations.psd",
    thumb: "assets/thumbs/hanging_by_rex_creations.jpg",
    views: [
      {
        id: "front",
        label: "Front",
        slots: [
          { type: "design", label: "Front print", path: "EDITION>FRONT>Design>FRONT" },
          { type: "color", label: "Collar color", path: "EDITION>FRONT>Design>Collar Color", default: "#141414" },
          { type: "color", label: "Inner trim color", path: "EDITION>FRONT>Design>Inner Color", default: "#E8B923" },
        ],
      },
      {
        id: "back",
        label: "Back",
        slots: [
          { type: "design", label: "Back print", path: "EDITION>BACK>Design>Back" },
          { type: "design", label: "Left sleeve", path: "EDITION>BACK>Design>Left Sleave" },
          { type: "design", label: "Right sleeve", path: "EDITION>BACK>Design>Right Sleve" },
          { type: "color", label: "Collar color", path: "EDITION>BACK>Design>Collar Color", default: "#141414" },
        ],
      },
    ],
  },
  {
    id: "round-neck-002",
    name: "Round Neck Jersey — 002",
    description: "Full front/back round-neck jersey with sleeves and V-neck collar trim.",
    psd: "mockups/round_neck_002.psd",
    thumb: "assets/thumbs/round_neck_002.jpg",
    views: [
      {
        id: "front",
        label: "Front",
        slots: [
          { type: "design", label: "Front print", path: "t shirt>FRONT>Layer 3" },
          { type: "design", label: "Left sleeve", path: "t shirt>FRONT>LEFT SLEEVE" },
          { type: "design", label: "Right sleeve", path: "t shirt>FRONT>RIGHT SLEEVE" },
          { type: "color", label: "Collar color", path: "V NECK COLLAR - 05>COLLAR", default: "#141414" },
          { type: "color", label: "Collar inner trim", path: "V NECK COLLAR - 05>Inner Collar copy", default: "#E8B923" },
          { type: "color", label: "Front panel color 1", path: "t shirt>FRONT>Color Fill 1", default: "#141414" },
          { type: "color", label: "Front panel color 2", path: "t shirt>FRONT>Color Fill 4", default: "#3B63FF" },
        ],
      },
      {
        id: "back",
        label: "Back",
        slots: [
          { type: "design", label: "Back print", path: "t shirt>BACK>Layer 5" },
          { type: "design", label: "Back detail 1", path: "t shirt>BACK>MOCKUP-03 copy" },
          { type: "design", label: "Back detail 2", path: "t shirt>BACK>MOCKUP-04 copy" },
          { type: "color", label: "Back panel color", path: "t shirt>BACK>Color Fill 2", default: "#141414" },
        ],
      },
    ],
  },
];
