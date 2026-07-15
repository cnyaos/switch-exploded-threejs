import { readFileSync, writeFileSync } from "node:fs";

const specPath = new URL("./object-sculpt-spec.json", import.meta.url);
const spec = JSON.parse(readFileSync(specPath, "utf8"));
const primary = "references/微信图片_20260715061031_38_380.jpg";

const evidence = {
  assembled: "references/微信图片_20260715061029_37_380.jpg",
  exploded: primary,
  redFront: "references/微信图片_20260715061039_41_380.jpg",
  redBack: "references/微信图片_20260715061041_42_380.jpg",
  redRail: "references/微信图片_20260715061038_40_380.jpg",
  cyanFront: "references/微信图片_20260715061036_39_380.jpg",
  cyanBack: "references/微信图片_20260715061044_44_380.jpg",
  cyanRail: "references/微信图片_20260715061042_43_380.jpg",
  consoleFront: "references/微信图片_20260715061045_45_380.jpg",
  consoleBack: "references/微信图片_20260715061047_46_380.jpg"
};

const attachment = (parentId, socket, start, end, contactType = "surface-contact") => ({
  parentId,
  parentSocket: socket,
  localStart: start,
  localEnd: end,
  baseRadius: 0.08,
  endRadius: 0.08,
  embedDepth: contactType === "socket" ? 0.12 : 0.04,
  overlap: contactType === "socket" ? 0.16 : 0.05,
  contactType,
  gapTolerance: 0.08,
  evidenceRefs: [socket.includes("left") ? "cyan-back-rail" : socket.includes("right") ? "red-back-rail" : "assembled-front"]
});

const component = ({ id, name, level, role, parent = "root", primitive = "box", dimensions, position, material, importance = 0.8, confidence = 0.86, socket = "body-surface", localFeatures = [], repetitionRef = [], animationRole = "static", collider = "box", attach = true }) => ({
  id,
  name,
  level,
  role,
  importance,
  confidence,
  primitive,
  geometryDescriptor: {
    topologyIntent: level === "macro" ? "bevelled hard-surface shell with stable silhouette" : "low-poly real-time detail with bevel-highlight edges",
    edgeTreatment: { type: primitive === "cylinder" ? "rounded" : "bevel", bevelRadius: level === "macro" ? 0.22 : 0.06, segments: level === "macro" ? 5 : 3 },
    deformationStack: primitive === "extrude" ? ["rounded-rectangle profile", "controlled front/back bevel"] : [],
    uvStrategy: "generated planar or cylindrical projection aligned to component axes",
    normalStrategy: "vertex normals with bevel geometry and independent micro-normal material response"
  },
  parent,
  attachment: parent && attach ? attachment(parent, socket, position, position, socket.includes("rail") ? "socket" : "surface-contact") : null,
  dimensions: { ...dimensions, units: "cm", confidence },
  transform: { position, rotation: [0, 0, 0], scale: [1, 1, 1] },
  actionProfile: {
    animationRole,
    pivot: { mode: animationRole === "detachable" ? "rail-socket" : "center", localPosition: [0, 0, 0], axis: animationRole === "detachable" ? [1, 0, 0] : [0, 1, 0], confidence },
    transformChannels: { translate: animationRole !== "static", rotate: true, scale: false, bend: false, twist: false, detach: animationRole === "detachable", visibility: true, materialState: true },
    sockets: socket.includes("rail") ? [{ id: socket, position: [0, 0, 0], axis: [1, 0, 0] }] : [],
    collider: { type: collider, offset: [0, 0, 0], scale: [dimensions.width, dimensions.height, dimensions.depth], isTrigger: false, notes: "Simplified runtime collider proxy." },
    constraints: animationRole === "detachable" ? [{ type: "slide", axis: [1, 0, 0], min: 0, max: 5.5 }] : [],
    destruction: { breakable: false, fractureGroup: id, seamRefs: socket.includes("rail") ? [socket] : [], detachableFragments: animationRole === "detachable" ? [id] : [], breakImpulse: 0, debrisMaterial: material }
  },
  material,
  materialLayers: [material],
  deformations: [],
  joints: socket.includes("rail") ? ["precision sliding rail"] : [],
  seams: socket.includes("rail") ? [socket] : [],
  localFeatures,
  repetitionRefs: repetitionRef,
  surfaceDetail: {
    macroRoughness: material === "screen-glass" ? 0.12 : 0.48,
    microRoughness: material === "screen-glass" ? 0.04 : 0.14,
    bumpAmplitude: material.includes("plastic") ? 0.006 : 0.002,
    normalPattern: material.includes("plastic") ? "fine injection-moulded plastic grain" : "subtle manufacturing micro-normal",
    displacementPattern: "none; silhouette relief uses geometry",
    occlusionPattern: "contact AO at seams, button wells, rail channels, and screen bezel",
    edgeWearPattern: "subtle hand-contact polishing on exposed bevels",
    notes: "Keep micro detail below silhouette scale."
  },
  evidenceRefs: localFeatures.flatMap((feature) => feature.evidenceRefs ?? []).length ? [...new Set(localFeatures.flatMap((feature) => feature.evidenceRefs ?? []))] : ["assembled-front"],
  details: localFeatures.map((feature) => feature.name),
  fidelityTier: level === "macro" ? "blockout" : level === "meso" ? "mid detail" : "close-up detail"
});

const feature = (id, name, placement, size, evidenceRefs) => ({ id, name, type: name.toLowerCase().includes("logo") ? "decal region" : "local geometry", placement, approximateSize: size, orientation: "front-facing unless named otherwise", materialEffect: "separate local roughness and value response", geometryEffect: "independent mesh, shallow recess, or raised control", confidence: 0.88, evidenceRefs });

const materialFromBase = (id, name, baseColor, roughness, metalness, notes, localOverrides = []) => {
  const material = structuredClone(spec.materials[0]);
  material.id = id;
  material.name = name;
  material.baseColor = baseColor;
  material.color = baseColor;
  material.albedo = { dominant: baseColor, secondary: localOverrides.map((entry) => entry.color).filter(Boolean), samplingNotes: notes };
  material.colorVariation = { palette: [baseColor, ...material.albedo.secondary], pattern: id === "screen-glass" ? "very-low-frequency reflected gradient" : "subtle moulded-plastic mottling", amplitude: id === "screen-glass" ? 0.03 : 0.055, heightCorrelation: 0.08 };
  material.roughness = { base: roughness, variation: id === "screen-glass" ? 0.04 : 0.1, map: "independent-procedural-field", localResponse: id === "screen-glass" ? "glossy screen with slightly rougher fingerprint zones" : "slightly smoother hand-contact bevels and rougher recessed seams" };
  material.metalness = { base: metalness, variation: metalness ? 0.08 : 0 };
  material.normal = { pattern: id === "screen-glass" ? "subtle optical waviness" : "independent fine-grain normal field", strength: id === "screen-glass" ? 0.025 : 0.12, scale: 64, space: "tangent" };
  material.bump = { pattern: id === "screen-glass" ? "none" : "independent micro-height field", amplitude: id === "screen-glass" ? 0 : 0.008, scale: 72 };
  material.ambientOcclusion = { cavityStrength: 0.2, contactShadowBias: 0.4, notes: "AO limited to seams, sockets, button wells, and rail channels." };
  material.wear = { edgeWear: id === "screen-glass" ? 0.01 : 0.07, scratches: id === "screen-glass" ? ["sparse hairline front-plane scratches"] : ["subtle directional contact scuffs"], chips: [] };
  material.dirt = { amount: 0.025, cavityBias: 0.55, color: "#101216" };
  material.localOverrides = localOverrides;
  material.notes = notes;
  return material;
};

spec.suitability = "pass";
spec.scores = { object_isolation: 3, silhouette_readability: 3, depth_inference: 3, primitive_decomposition: 3, material_procedurality: 3, occlusion_risk: 2, interaction_fit: 3 };
spec.preSpecAssessment.unknownsToResolveBeforeImplementation = [];
spec.assumptions = [
  "Use 1 scene unit = 10 mm and official dimensions as the macro scale anchor.",
  "Model the standard LCD Switch shown in the references, not the OLED or Switch 2 variants.",
  "Represent tiny rear legal text as grouped decal bars while keeping the recognizable Switch mark.",
  "Simplify hidden rail teeth and internal electronics; preserve visible channels, seams, sockets, and slide behavior."
];
spec.coordinateFrame = { front: "+Z is the display/front face", up: "+Y follows the 102 mm device height", scaleReference: "1 scene unit = 10 mm; assembled width 23.9 units, height 10.2 units, shell depth 1.39 units" };
spec.silhouette = {
  boundingShape: "wide 23.9:10.2 handheld rectangle with black central display and rounded cyan/red end controllers",
  aspectRatios: ["assembled width:height = 2.343", "console width:height = 1.696", "Joy-Con width:height = 0.352"],
  symmetry: "central console is mostly bilateral; controller colors and control layouts are intentionally asymmetric",
  dominantCurves: ["large controller outer-end radius", "soft shell corner bevels", "convex analog-stick caps", "shoulder bumper arcs"],
  negativeSpaces: ["thin screen-to-bezel border", "controller-to-console rail seams", "exploded gaps between three primary parts"],
  landmarks: ["6.2-inch screen", "cyan left controller", "red right controller", "two analog sticks", "ABXY cluster", "directional button cluster"]
};

spec.viewEvidence = [
  { id: "assembled-front", view: "assembled front/top", sourceImage: evidence.assembled, imageRegion: { x: 0, y: 0, width: 1, height: 1, units: "normalized" }, observations: ["complete three-part proportion", "cyan left and red right control asymmetry", "screen/bezel ratio"], confidence: 0.96 },
  { id: "exploded-front", view: "exploded front", sourceImage: evidence.exploded, imageRegion: { x: 0, y: 0, width: 1, height: 1, units: "normalized" }, observations: ["exact three-part hierarchy", "rail-side separation axis", "relative controller and console lengths"], confidence: 0.97 },
  { id: "red-front", view: "right Joy-Con front", sourceImage: evidence.redFront, imageRegion: { x: 0.12, y: 0.18, width: 0.78, height: 0.7, units: "normalized" }, observations: ["ABXY cluster", "lower analog stick", "plus and home controls", "red shell wear"], confidence: 0.95 },
  { id: "red-back-rail", view: "right Joy-Con back/rail", sourceImage: evidence.redBack, imageRegion: { x: 0.08, y: 0.2, width: 0.78, height: 0.66, units: "normalized" }, observations: ["black shoulder bumpers", "rear shell curvature", "rail-side screws"], confidence: 0.91 },
  { id: "cyan-front", view: "left Joy-Con front", sourceImage: evidence.cyanFront, imageRegion: { x: 0.12, y: 0.2, width: 0.76, height: 0.63, units: "normalized" }, observations: ["upper analog stick", "four directional buttons", "minus/capture controls", "cyan shell"], confidence: 0.95 },
  { id: "cyan-back-rail", view: "left Joy-Con back/rail", sourceImage: evidence.cyanRail, imageRegion: { x: 0.16, y: 0.25, width: 0.7, height: 0.55, units: "normalized" }, observations: ["SL/SR buttons", "sync button", "dark sliding rail", "rear shoulder transition"], confidence: 0.93 },
  { id: "console-front", view: "console front three-quarter", sourceImage: evidence.consoleFront, imageRegion: { x: 0.05, y: 0.2, width: 0.9, height: 0.7, units: "normalized" }, observations: ["glossy display glass", "deep black bezel", "thin central shell", "bottom USB-C edge"], confidence: 0.94 },
  { id: "console-back", view: "console back", sourceImage: evidence.consoleBack, imageRegion: { x: 0.05, y: 0.18, width: 0.9, height: 0.74, units: "normalized" }, observations: ["kickstand panel", "rear Switch mark", "vent rows", "lower legal label zone", "corner screws"], confidence: 0.96 }
];

const root = component({ id: "root", name: "Three-Part Switch Assembly", level: "macro", role: "assembly-root", parent: null, primitive: "box", dimensions: { width: 23.9, height: 10.2, depth: 2.84 }, position: [0, 0, 0], material: "black-plastic", importance: 1, confidence: 0.98, attach: false, animationRole: "root", collider: "compound" });
const consoleBody = component({ id: "console-body", name: "Central Display Console", level: "macro", role: "body", primitive: "extrude", dimensions: { width: 17.3, height: 10.2, depth: 1.39 }, position: [0, 0, 0], material: "black-plastic", importance: 1, confidence: 0.97, localFeatures: [feature("top-ports", "top power volume and card-slot features", "top edge", [6.2, 0.2, 0.15], ["console-front"]), feature("bottom-usbc", "USB-C recessed opening", "bottom center edge", [1.0, 0.3, 0.22], ["console-front"])] });
const leftJoy = component({ id: "joycon-left", name: "Cyan Left Joy-Con", level: "macro", role: "detachable-controller", primitive: "extrude", dimensions: { width: 3.59, height: 10.2, depth: 2.84 }, position: [-10.245, 0, 0.38], material: "cyan-plastic", importance: 1, confidence: 0.98, socket: "console-left-rail", animationRole: "detachable", collider: "compound", localFeatures: [feature("left-shell-seam", "moulded shell seam", "side perimeter", [3.3, 9.8, 0.04], ["cyan-front", "cyan-back-rail"])] });
const rightJoy = component({ id: "joycon-right", name: "Red Right Joy-Con", level: "macro", role: "detachable-controller", primitive: "extrude", dimensions: { width: 3.59, height: 10.2, depth: 2.84 }, position: [10.245, 0, 0.38], material: "red-plastic", importance: 1, confidence: 0.98, socket: "console-right-rail", animationRole: "detachable", collider: "compound", localFeatures: [feature("right-shell-seam", "moulded shell seam", "side perimeter", [3.3, 9.8, 0.04], ["red-front", "red-back-rail"])] });

spec.componentTree = [
  root,
  consoleBody,
  leftJoy,
  rightJoy,
  component({ id: "screen-bezel", name: "Display Bezel", level: "meso", role: "front-panel", parent: "console-body", primitive: "extrude", dimensions: { width: 16.5, height: 9.35, depth: 0.18 }, position: [0, 0, 0.78], material: "bezel-plastic", importance: 0.94, confidence: 0.94, socket: "console-front", localFeatures: [feature("speaker-pair", "paired front speaker slots", "lower left and right bezel", [0.8, 0.15, 0.04], ["assembled-front"])] }),
  component({ id: "screen-glass", name: "Display Glass", level: "meso", role: "screen", parent: "screen-bezel", primitive: "plane-card", dimensions: { width: 13.65, height: 7.68, depth: 0.05 }, position: [0, 0, 0.94], material: "screen-glass", importance: 0.98, confidence: 0.95, socket: "bezel-screen-recess", collider: "box", localFeatures: [feature("screen-active-area", "recessed dark active display area", "front center", [13.4, 7.4, 0.02], ["console-front", "assembled-front"])] }),
  component({ id: "kickstand", name: "Rear Kickstand", level: "meso", role: "hinged-panel", parent: "console-body", primitive: "extrude", dimensions: { width: 3.25, height: 7.7, depth: 0.12 }, position: [-6.0, -0.25, -0.78], material: "bezel-plastic", importance: 0.74, confidence: 0.92, socket: "rear-left-hinge", animationRole: "articulated", localFeatures: [feature("kickstand-seam", "recessed kickstand perimeter seam", "rear left", [3.4, 7.9, 0.03], ["console-back"])] }),
  component({ id: "console-left-rail", name: "Console Left Rail", level: "meso", role: "connector", parent: "console-body", primitive: "box", dimensions: { width: 0.28, height: 9.4, depth: 1.25 }, position: [-8.76, 0, 0], material: "rail-metal", importance: 0.9, confidence: 0.91, socket: "console-left-rail", localFeatures: [feature("left-rail-channel", "recessed rail channel", "left side", [0.22, 8.8, 0.45], ["exploded-front"])] }),
  component({ id: "console-right-rail", name: "Console Right Rail", level: "meso", role: "connector", parent: "console-body", primitive: "box", dimensions: { width: 0.28, height: 9.4, depth: 1.25 }, position: [8.76, 0, 0], material: "rail-metal", importance: 0.9, confidence: 0.91, socket: "console-right-rail", localFeatures: [feature("right-rail-channel", "recessed rail channel", "right side", [0.22, 8.8, 0.45], ["exploded-front"])] }),
  component({ id: "left-controller-rail", name: "Left Joy-Con Inner Rail", level: "meso", role: "connector", parent: "joycon-left", primitive: "box", dimensions: { width: 0.36, height: 8.7, depth: 1.12 }, position: [1.72, 0, -0.12], material: "rail-metal", importance: 0.9, confidence: 0.94, socket: "console-left-rail", localFeatures: [feature("left-sl-sr", "SL SR and sync rail buttons", "inner rail face", [0.25, 4.8, 0.12], ["cyan-back-rail"])] }),
  component({ id: "right-controller-rail", name: "Right Joy-Con Inner Rail", level: "meso", role: "connector", parent: "joycon-right", primitive: "box", dimensions: { width: 0.36, height: 8.7, depth: 1.12 }, position: [-1.72, 0, -0.12], material: "rail-metal", importance: 0.9, confidence: 0.94, socket: "console-right-rail", localFeatures: [feature("right-sl-sr", "SL SR and sync rail buttons", "inner rail face", [0.25, 4.8, 0.12], ["red-back-rail"])] }),
  component({ id: "left-stick", name: "Left Analog Stick", level: "meso", role: "control", parent: "joycon-left", primitive: "cylinder", dimensions: { width: 1.5, height: 1.5, depth: 1.15, radius: 0.75 }, position: [-0.15, 2.62, 1.42], material: "control-rubber", importance: 0.9, confidence: 0.96, socket: "left-front-stick", localFeatures: [feature("left-stick-cap", "concave thumb cap with rim", "upper front", [1.5, 1.5, 0.35], ["cyan-front"])] }),
  component({ id: "left-dpad", name: "Left Directional Button Cluster", level: "meso", role: "control-cluster", parent: "joycon-left", primitive: "instanced-cluster", dimensions: { width: 1.9, height: 1.9, depth: 0.28 }, position: [0.16, -0.4, 1.42], material: "control-rubber", importance: 0.88, confidence: 0.96, socket: "left-front-buttons", repetitionRef: ["left-direction-buttons"] }),
  component({ id: "left-utility-controls", name: "Minus and Capture Controls", level: "micro", role: "control-cluster", parent: "joycon-left", primitive: "instanced-cluster", dimensions: { width: 1.6, height: 4.8, depth: 0.2 }, position: [0, 0, 1.42], material: "control-rubber", confidence: 0.92, socket: "left-front-buttons", localFeatures: [feature("minus-button", "minus button", "upper inner front", [0.62, 0.2, 0.12], ["cyan-front"]), feature("capture-button", "square capture button", "lower inner front", [0.58, 0.58, 0.12], ["cyan-front"])] }),
  component({ id: "left-shoulder", name: "Left L/ZL Shoulder Assembly", level: "meso", role: "control", parent: "joycon-left", primitive: "extrude", dimensions: { width: 3.0, height: 1.25, depth: 1.72 }, position: [0, 4.55, 0], material: "control-rubber", importance: 0.74, confidence: 0.9, socket: "left-top-shoulder" }),
  component({ id: "right-abxy", name: "Right ABXY Button Cluster", level: "meso", role: "control-cluster", parent: "joycon-right", primitive: "instanced-cluster", dimensions: { width: 1.9, height: 1.9, depth: 0.28 }, position: [-0.1, 1.75, 1.42], material: "control-rubber", importance: 0.92, confidence: 0.97, socket: "right-front-buttons", repetitionRef: ["right-abxy-buttons"] }),
  component({ id: "right-stick", name: "Right Analog Stick", level: "meso", role: "control", parent: "joycon-right", primitive: "cylinder", dimensions: { width: 1.5, height: 1.5, depth: 1.15, radius: 0.75 }, position: [0.05, -1.45, 1.42], material: "control-rubber", importance: 0.9, confidence: 0.96, socket: "right-front-stick", localFeatures: [feature("right-stick-cap", "concave thumb cap with rim", "lower front", [1.5, 1.5, 0.35], ["red-front"])] }),
  component({ id: "right-utility-controls", name: "Plus and Home Controls", level: "micro", role: "control-cluster", parent: "joycon-right", primitive: "instanced-cluster", dimensions: { width: 1.6, height: 4.8, depth: 0.2 }, position: [0, 0, 1.42], material: "control-rubber", confidence: 0.92, socket: "right-front-buttons", localFeatures: [feature("plus-button", "plus button", "upper inner front", [0.62, 0.62, 0.12], ["red-front"]), feature("home-button", "ringed home button", "lower inner front", [0.64, 0.64, 0.12], ["red-front"])] }),
  component({ id: "right-shoulder", name: "Right R/ZR Shoulder Assembly", level: "meso", role: "control", parent: "joycon-right", primitive: "extrude", dimensions: { width: 3.0, height: 1.25, depth: 1.72 }, position: [0, 4.55, 0], material: "control-rubber", importance: 0.74, confidence: 0.9, socket: "right-top-shoulder" }),
  component({ id: "rear-vents", name: "Rear Vent Rows", level: "micro", role: "surface-detail", parent: "console-body", primitive: "instanced-cluster", dimensions: { width: 9.4, height: 0.38, depth: 0.06 }, position: [1.2, -3.35, -0.75], material: "bezel-plastic", confidence: 0.9, socket: "rear-surface", repetitionRef: ["rear-vent-slots"], localFeatures: [feature("vent-row", "two repeated recessed vent rows", "rear lower third", [9.4, 0.38, 0.05], ["console-back"])] }),
  component({ id: "rear-branding", name: "Rear Branding and Label Group", level: "micro", role: "decal", parent: "console-body", primitive: "plane-card", dimensions: { width: 8.6, height: 4.2, depth: 0.02 }, position: [1.4, 0.25, -0.78], material: "white-decal", confidence: 0.9, socket: "rear-surface", localFeatures: [feature("switch-logo", "Nintendo Switch logo and label bars", "rear center", [5.2, 3.0, 0.01], ["console-back"])] }),
  component({ id: "shell-screws", name: "Visible Shell Screw System", level: "micro", role: "fastener-system", parent: "root", primitive: "instanced-cluster", dimensions: { width: 22.8, height: 9.4, depth: 0.08 }, position: [0, 0, -0.75], material: "rail-metal", confidence: 0.84, socket: "rear-surface", repetitionRef: ["shell-fasteners"] })
];

spec.materials = [
  materialFromBase("black-plastic", "Console Black ABS", "#101418", 0.58, 0, "Matte black console shell with soft injection-moulded grain and lightly polished handling edges.", [{ region: "rear lower edge and corners", color: "#171b20", roughnessDelta: -0.08, bumpDelta: 0.01, strength: 0.35, evidenceRefs: ["console-back"] }]),
  materialFromBase("bezel-plastic", "Deep Black Bezel", "#06080b", 0.36, 0, "Smoother deep-black bezel and rear kickstand surfaces.", [{ region: "screen surround", color: "#020305", roughnessDelta: -0.08, bumpDelta: -0.004, strength: 0.5, evidenceRefs: ["console-front"] }]),
  materialFromBase("screen-glass", "Dark Display Glass", "#090e12", 0.1, 0, "Dark glossy glass-like screen with controlled clearcoat reflection; screen remains off as photographed.", [{ region: "active display center", color: "#11191d", roughnessDelta: -0.025, bumpDelta: 0, strength: 0.4, evidenceRefs: ["console-front"] }]),
  materialFromBase("cyan-plastic", "Cyan Left Controller Plastic", "#00C3E2", 0.48, 0, "Bright cyan moulded shell sampled from the supplied left-controller views.", [{ region: "outer grip and shoulder edges", color: "#00AFCB", roughnessDelta: 0.05, bumpDelta: 0.004, strength: 0.35, evidenceRefs: ["cyan-front", "cyan-back-rail"] }]),
  materialFromBase("red-plastic", "Neon Red Right Controller Plastic", "#FF2B47", 0.5, 0, "Neon red moulded shell sampled from the supplied right-controller views, with minor edge scuffs.", [{ region: "outer grip and rail seam", color: "#E51F38", roughnessDelta: 0.07, bumpDelta: 0.005, strength: 0.4, evidenceRefs: ["red-front", "red-back-rail"] }]),
  materialFromBase("control-rubber", "Control Rubber and Black Buttons", "#090B0E", 0.42, 0, "Black analog caps, face buttons, shoulder bumpers, and utility controls with rubber/plastic highlight breakup.", [{ region: "thumb-stick cap tops", color: "#15191D", roughnessDelta: 0.12, bumpDelta: 0.006, strength: 0.6, evidenceRefs: ["cyan-front", "red-front"] }]),
  materialFromBase("rail-metal", "Dark Rail Metal", "#15191E", 0.3, 0.58, "Dark coated metal rail channels and fasteners with narrow conductive highlights.", [{ region: "rail contact crests", color: "#303741", roughnessDelta: -0.1, bumpDelta: -0.002, strength: 0.35, evidenceRefs: ["cyan-back-rail", "red-back-rail"] }]),
  materialFromBase("white-decal", "White Printed Markings", "#E9EEF0", 0.72, 0, "Thin white screen-print decal for rear brand mark and button glyphs.", [])
];

spec.repetitionSystems = [
  { id: "left-direction-buttons", name: "Four directional face buttons", componentRefs: ["left-dpad"], count: 4, primitive: "cylinder", distribution: "cross arrangement at 90 degree intervals around the left button center", variation: "consistent size; glyph orientation changes", evidenceRefs: ["cyan-front"] },
  { id: "right-abxy-buttons", name: "Four ABXY face buttons", componentRefs: ["right-abxy"], count: 4, primitive: "cylinder", distribution: "diamond arrangement around the right upper control center", variation: "consistent size; A/B/X/Y glyph changes", evidenceRefs: ["red-front"] },
  { id: "rear-vent-slots", name: "Rear vent perforation rows", componentRefs: ["rear-vents"], count: 28, primitive: "box", distribution: "two horizontal rows with central spacing interruption", variation: "uniform slot scale", evidenceRefs: ["console-back"] },
  { id: "shell-fasteners", name: "Visible shell fasteners", componentRefs: ["shell-screws"], count: 8, primitive: "cylinder", distribution: "controller rail/rear console corners and lower edge", variation: "minor depth variation only", evidenceRefs: ["console-back", "cyan-back-rail", "red-back-rail"] }
];

spec.qualityTargets = { targetFidelity: 0.84, mustMatch: ["three-part assembled/exploded silhouette", "cyan-left/red-right controller asymmetry", "screen and bezel layering", "rail attachment alignment", "distinct plastic glass and metal material response", "front control clusters and rear kickstand/vents"], niceToHave: ["small button glyphs", "rear regulatory decal bars", "subtle reference wear and scratches"], fpsTarget: 60, reviewViewpoints: ["assembled-front", "exploded-front", "front-three-quarter", "rear-three-quarter", "rail-side-close-up"] };
spec.featureReviewTargets = [
  { id: "three-part-silhouette", name: "Assembled and exploded three-part silhouette", tier: "critical", passIds: ["blockout", "interaction-pass"], minimumScore: 0.82, mustPass: true, componentRefs: ["console-body", "joycon-left", "joycon-right"], evidenceRefs: ["assembled-front", "exploded-front"] },
  { id: "rail-attachment", name: "Controller rail alignment and attachment", tier: "critical", passIds: ["structural-pass", "form-refinement", "interaction-pass"], minimumScore: 0.8, mustPass: true, componentRefs: ["console-left-rail", "console-right-rail", "left-controller-rail", "right-controller-rail"], evidenceRefs: ["exploded-front", "cyan-back-rail", "red-back-rail"] },
  { id: "joycon-control-systems", name: "Asymmetric left and right control systems", tier: "critical", passIds: ["structural-pass", "form-refinement", "surface-pass"], minimumScore: 0.8, mustPass: true, componentRefs: ["left-stick", "left-dpad", "right-stick", "right-abxy"], evidenceRefs: ["cyan-front", "red-front"] },
  { id: "console-layering", name: "Screen bezel shell and rear kickstand layering", tier: "critical", passIds: ["form-refinement", "material-pass"], minimumScore: 0.78, mustPass: true, componentRefs: ["console-body", "screen-bezel", "screen-glass", "kickstand"], evidenceRefs: ["console-front", "console-back"] },
  { id: "material-response", name: "Cyan red black glass and metal response", tier: "critical", passIds: ["material-pass", "surface-pass", "lighting-pass"], minimumScore: 0.76, mustPass: true, componentRefs: ["console-body", "joycon-left", "joycon-right", "screen-glass"], evidenceRefs: ["assembled-front", "console-front"] },
  { id: "rear-detail-system", name: "Kickstand vents branding and ports", tier: "important", passIds: ["surface-pass", "lighting-pass"], minimumScore: 0.66, mustPass: false, componentRefs: ["kickstand", "rear-vents", "rear-branding"], evidenceRefs: ["console-back"] }
];

for (const pass of spec.buildPasses) pass.componentRefs = spec.componentTree.map((item) => item.id);
spec.actionReadiness.defaultRigType = "three-part detachable sliding assembly";
spec.actionReadiness.rootMotionNode = "root";
spec.lodPlan = [
  { tier: "near", distance: 0, strategy: "full buttons, glyph decals, rails, vents, screws, glass and material layers" },
  { tier: "mid", distance: 28, strategy: "retain three-part silhouette and control clusters; simplify screws and vent depths" },
  { tier: "far", distance: 55, strategy: "merge static detail within each of the three primary components and retain color/material zones" }
];
spec.performanceBudget = { qualityPriority: "reference-fidelity", targetTriangles: 90000, maxDrawCalls: 85, textureSize: 1024, fpsTarget: 60, optimizationPolicy: "Preserve the three-part silhouette, button systems, rail joints, and screen layering; instance repeated controls/vents and cap DPR at 2." };
spec.lightingFromPhoto = ["neutral studio key from upper-left/front at approximately 4800K", "cool low-intensity fill from front-right", "cyan/red edge-separation rim from rear", "ACES filmic tone mapping with exposure near 1.05", "warm gray background and soft contact shadow plane"];
spec.proceduralStrategy = ["Use bevelled extruded rounded-rectangle shells for console and controller bodies.", "Use independent stable Groups for console, left Joy-Con, and right Joy-Con; animate controller pivots along rail X axes.", "Use cylinder/lathe controls and instanced clusters for ABXY, direction buttons, vents, and screws.", "Layer bezel, screen glass, active display plane, rails, kickstand, ports, and rear decals as separate meshes.", "Generate independent micro roughness/height fields for plastic and use clearcoat-like response for screen glass.", "Expose nodes, meshes, sockets, colliders, and detachable groups through root.userData.sculptRuntime."];
spec.animationAnchors = ["joycon-left pivot slides from x=-10.245 to x=-14.2", "joycon-right pivot slides from x=10.245 to x=14.2", "console-left-rail and console-right-rail sockets define assembled endpoints", "kickstand rear-left hinge remains independently addressable"];
spec.destructionAnchors = ["joycon-left and joycon-right are detachable groups at rail seams", "console screen glass is a separate non-breakable display layer", "kickstand is a separate hinged rear panel"];
spec.risks = ["The photos contain soft perspective and lens distortion, so sub-millimetre bevels and exact rail internals remain approximate.", "Colored shells show real wear and lighting variation; procedural material reproduces the overall response rather than every scratch.", "Rear legal text is simplified to protect performance and readability at browser viewing distance."];

writeFileSync(specPath, `${JSON.stringify(spec, null, 2)}\n`);
