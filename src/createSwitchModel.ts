import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type SwitchModelHandles = {
  root: THREE.Group;
  consoleNode: THREE.Group;
  leftNode: THREE.Group;
  rightNode: THREE.Group;
  assembled: { leftX: number; rightX: number };
  exploded: { leftX: number; rightX: number };
};

type Side = "left" | "right";

const C = {
  cyan: "#00758f",
  red: "#a8072b",
  body: "#1d2126",
  bezel: "#07090b",
  rubber: "#101316",
  rail: "#343b41",
  steel: "#8b959b",
  white: "#edf1f2"
};

function noiseTexture(base: string, variation: number, grayscale = false) {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(size, size);
  const color = new THREE.Color(base).convertLinearToSRGB();
  const grayscaleBase = Number.parseInt(base.slice(1, 3), 16) || 128;
  for (let i = 0; i < size * size; i += 1) {
    const seeded = Math.sin((i + 1) * 12.9898 + 78.233) * 43758.5453;
    const fine = ((seeded - Math.floor(seeded)) - 0.5) * variation;
    const broad = Math.sin((i % size) * 0.17) * variation * 0.08;
    const n = fine + broad;
    const offset = i * 4;
    if (grayscale) {
      const value = Math.round(THREE.MathUtils.clamp(grayscaleBase + n * 255, 0, 255));
      image.data[offset] = value;
      image.data[offset + 1] = value;
      image.data[offset + 2] = value;
    } else {
      image.data[offset] = Math.round(THREE.MathUtils.clamp((color.r + n) * 255, 0, 255));
      image.data[offset + 1] = Math.round(THREE.MathUtils.clamp((color.g + n) * 255, 0, 255));
      image.data[offset + 2] = Math.round(THREE.MathUtils.clamp((color.b + n) * 255, 0, 255));
    }
    image.data[offset + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2.5, 2.5);
  texture.anisotropy = 8;
  if (!grayscale) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function plasticMaterial(color: string, roughness: number, textureStrength = 0.018) {
  const map = noiseTexture(color, textureStrength);
  const roughnessHex = Math.round(roughness * 255).toString(16).padStart(2, "0");
  const roughnessMap = noiseTexture(`#${roughnessHex}${roughnessHex}${roughnessHex}`, 0.08, true);
  const bumpMap = noiseTexture("#808080", 0.1, true);
  return new THREE.MeshStandardMaterial({
    map,
    color: 0xffffff,
    roughness: 1,
    roughnessMap,
    metalness: 0,
    bumpMap,
    bumpScale: 0.009,
    envMapIntensity: 0.72
  });
}

const M = {
  cyan: plasticMaterial(C.cyan, 0.5, 0.012),
  red: plasticMaterial(C.red, 0.5, 0.012),
  body: plasticMaterial(C.body, 0.57, 0.01),
  bezel: plasticMaterial(C.bezel, 0.36, 0.006),
  rubber: plasticMaterial(C.rubber, 0.68, 0.012),
  rail: new THREE.MeshStandardMaterial({ color: C.rail, roughness: 0.35, metalness: 0.48 }),
  steel: new THREE.MeshStandardMaterial({ color: C.steel, roughness: 0.29, metalness: 0.86 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x03080b, roughness: 0.14, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, reflectivity: 0.72, envMapIntensity: 0.46 }),
  glassHighlight: new THREE.MeshBasicMaterial({ color: 0x8db9c0, transparent: true, opacity: 0.03, depthWrite: false, blending: THREE.AdditiveBlending }),
  white: new THREE.MeshBasicMaterial({ color: C.white, toneMapped: false })
};

function finish(mesh: THREE.Mesh, name: string, shadow = true) {
  mesh.name = name;
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  return mesh;
}

function rounded(width: number, height: number, depth: number, radius: number, material: THREE.Material, name: string, segments = 6) {
  return finish(new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, segments, radius), material), name);
}

function cylinder(radius: number, depth: number, material: THREE.Material, name: string, segments = 48) {
  const mesh = finish(new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, segments), material), name);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

function instancedRounded(
  width: number,
  height: number,
  depth: number,
  radius: number,
  material: THREE.Material,
  name: string,
  positions: Array<[number, number, number]>
) {
  const instances = new THREE.InstancedMesh(new RoundedBoxGeometry(width, height, depth, 3, radius), material, positions.length);
  instances.name = name;
  instances.castShadow = true;
  instances.receiveShadow = true;
  const matrix = new THREE.Matrix4();
  positions.forEach(([x, y, z], index) => {
    matrix.makeTranslation(x, y, z);
    instances.setMatrixAt(index, matrix);
  });
  instances.instanceMatrix.needsUpdate = true;
  return instances;
}

function instancedScrews(name: string, positions: Array<[number, number, number]>) {
  const geometry = new THREE.CylinderGeometry(0.11, 0.11, 0.035, 20);
  const instances = new THREE.InstancedMesh(geometry, M.rail, positions.length);
  instances.name = name;
  instances.castShadow = true;
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  const scale = new THREE.Vector3(1, 1, 1);
  positions.forEach((position, index) => {
    matrix.compose(new THREE.Vector3(...position), quaternion, scale);
    instances.setMatrixAt(index, matrix);
  });
  instances.instanceMatrix.needsUpdate = true;
  return instances;
}

function makeLabel(text: string, width: number, height: number, fontSize = 74, weight = 700, color = C.white) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(128, Math.round(width * 180));
  canvas.height = Math.max(64, Math.round(height * 180));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = color;
  ctx.font = `${weight} ${fontSize}px Inter, Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lines = text.split("\n");
  const lineHeight = fontSize * 0.86;
  const firstY = canvas.height / 2 - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => ctx.fillText(line, canvas.width / 2, firstY + index * lineHeight + 1));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
  const label = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  label.renderOrder = 10;
  return label;
}

function makeRearBrand() {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 420;
  const ctx = canvas.getContext("2d")!;
  ctx.strokeStyle = "#d8dddf";
  ctx.fillStyle = "#d8dddf";
  ctx.lineWidth = 18;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.roundRect(180, 42, 112, 190, 54);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(348, 42, 112, 190, 54);
  ctx.fill();
  ctx.fillStyle = C.body;
  ctx.beginPath();
  ctx.arc(404, 147, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d8dddf";
  ctx.beginPath();
  ctx.arc(236, 113, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = "center";
  ctx.font = "700 42px Arial, sans-serif";
  ctx.fillText("N I N T E N D O", 320, 304);
  ctx.font = "800 72px Arial, sans-serif";
  ctx.fillText("SWITCH", 320, 378);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(4.25, 2.8), material);
  logo.name = "console-rear-brand-mark";
  logo.renderOrder = 10;
  return logo;
}

function labelAt(parent: THREE.Group, text: string, x: number, y: number, z: number, width: number, height: number, fontSize?: number, color?: string) {
  const label = makeLabel(text, width, height, fontSize, 700, color);
  label.position.set(x, y, z);
  parent.add(label);
  return label;
}

function joyConGeometry(side: Side, depth = 1.45) {
  const inner = side === "left" ? 1.795 : -1.795;
  const outer = -inner;
  const shape = new THREE.Shape();
  shape.moveTo(inner, -5.1);
  shape.lineTo(inner, 5.1);
  shape.lineTo(side === "left" ? -0.62 : 0.62, 5.1);
  shape.bezierCurveTo(
    side === "left" ? -1.36 : 1.36, 5.08,
    outer, 4.42,
    outer, 3.56
  );
  shape.lineTo(outer, -3.42);
  shape.bezierCurveTo(
    outer, -4.37,
    side === "left" ? -1.15 : 1.15, -5.1,
    side === "left" ? -0.48 : 0.48, -5.1
  );
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    curveSegments: 30,
    steps: 1,
    bevelEnabled: true,
    bevelSegments: 5,
    bevelSize: 0.14,
    bevelThickness: 0.14
  });
  geometry.translate(0, 0, -depth / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function addAnalog(parent: THREE.Group, x: number, y: number, name: string) {
  const group = new THREE.Group();
  group.name = `${name}-assembly`;
  group.position.set(x, y, 1.02);
  const socket = cylinder(0.76, 0.16, M.bezel, `${name}-socket`);
  group.add(socket);
  const neck = cylinder(0.39, 0.38, M.rubber, `${name}-neck`);
  neck.position.z = 0.28;
  group.add(neck);
  const cap = finish(new THREE.Mesh(new THREE.SphereGeometry(0.72, 48, 24), M.rubber), `${name}-cap`);
  cap.scale.set(1, 1, 0.31);
  cap.position.z = 0.57;
  group.add(cap);
  const thumb = cylinder(0.54, 0.035, M.bezel, `${name}-thumb-inset`);
  thumb.position.z = 0.79;
  group.add(thumb);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.035, 12, 48), M.rail);
  rim.name = `${name}-grip-ring`;
  rim.position.z = 0.815;
  group.add(rim);
  parent.add(group);
}

function addFaceButton(parent: THREE.Group, x: number, y: number, glyph: string, name: string) {
  const base = cylinder(0.365, 0.21, M.rubber, `${name}-button`);
  base.position.set(x, y, 1.13);
  parent.add(base);
  labelAt(parent, glyph, x, y, 1.265, 0.42, 0.42, 54, "#d5dadd");
}

function addDiamond(parent: THREE.Group, x: number, y: number, labels: [string, string, string, string], name: string) {
  const offsets: Array<[number, number]> = [[0, 0.6], [0.6, 0], [0, -0.6], [-0.6, 0]];
  offsets.forEach(([dx, dy], index) => addFaceButton(parent, x + dx, y + dy, labels[index], `${name}-${index + 1}`));
}

function addUtilityButton(parent: THREE.Group, x: number, y: number, kind: "capture" | "home", name: string) {
  const button = kind === "capture"
    ? rounded(0.5, 0.5, 0.17, 0.09, M.rubber, name)
    : cylinder(0.28, 0.17, M.rubber, name, 32);
  button.position.set(x, y, 1.1);
  parent.add(button);
  if (kind === "capture") {
    const inset = rounded(0.25, 0.25, 0.025, 0.04, M.body, `${name}-inset`);
    inset.position.set(x, y, 1.2);
    parent.add(inset);
  } else {
    const dot = cylinder(0.1, 0.025, M.body, `${name}-inset`, 24);
    dot.position.set(x, y, 1.2);
    parent.add(dot);
  }
}

function makeRail(name: string, x: number, sideSign: number, forConsole: boolean) {
  const rail = new THREE.Group();
  rail.name = name;
  rail.position.set(x, 0, -0.02);
  const spine = rounded(forConsole ? 0.35 : 0.3, 8.9, 0.74, 0.09, M.rail, `${name}-spine`, 4);
  rail.add(spine);
  const steel = rounded(0.105, 8.15, 0.4, 0.035, M.steel, `${name}-steel`, 3);
  steel.position.set(sideSign * 0.17, 0, 0.28);
  rail.add(steel);
  rail.add(instancedRounded(0.48, 0.27, 0.62, 0.05, M.rubber, `${name}-stops`, [
    [sideSign * 0.05, -3.72, 0.11],
    [sideSign * 0.05, 3.72, 0.11]
  ]));
  const latch = rounded(0.45, 0.52, 0.24, 0.08, M.rubber, `${name}-latch`);
  latch.position.set(sideSign * 0.12, -2.0, 0.42);
  rail.add(latch);
  return rail;
}

function addShoulders(node: THREE.Group, material: THREE.Material, name: string, side: Side) {
  const outerOffset = side === "left" ? -0.56 : 0.56;
  const shoulder = rounded(2.16, 0.5, 1.16, 0.22, M.rubber, `${name}-shoulder`);
  shoulder.position.set(outerOffset, 4.91, -0.02);
  node.add(shoulder);
  shoulder.rotation.z = (side === "left" ? -1 : 1) * 0.035;
  const trigger = rounded(1.68, 0.42, 0.72, 0.2, M.rubber, `${name}-trigger`);
  trigger.position.set(outerOffset * 1.22, 4.72, -0.74);
  trigger.rotation.x = -0.12;
  node.add(trigger);
  const seam = rounded(1.72, 0.1, 0.13, 0.03, material, `${name}-shoulder-seam`, 3);
  seam.position.set(outerOffset, 4.59, 0.72);
  node.add(seam);
}

function addPlusMinus(node: THREE.Group, side: Side, shellMaterial: THREE.Material, name: string) {
  const x = side === "left" ? 0.68 : -0.68;
  const y = 4.0;
  const horizontal = rounded(0.66, 0.16, 0.15, 0.045, M.rubber, `${name}-horizontal`, 3);
  horizontal.position.set(x, y, 0.88);
  node.add(horizontal);
  if (side === "right") {
    const vertical = rounded(0.16, 0.66, 0.15, 0.045, M.rubber, `${name}-vertical`, 3);
    vertical.position.set(x, y, 0.88);
    node.add(vertical);
  }
  const seat = rounded(0.82, 0.82, 0.03, 0.18, shellMaterial, `${name}-seat`, 3);
  seat.position.set(x, y, 0.79);
  node.add(seat);
}

function addJoyCon(node: THREE.Group, side: Side) {
  const isLeft = side === "left";
  const name = `joycon-${side}`;
  const shellMaterial = isLeft ? M.cyan : M.red;
  const shell = finish(new THREE.Mesh(joyConGeometry(side), shellMaterial), `${name}-shell`);
  node.add(shell);
  const innerSign = isLeft ? 1 : -1;
  node.add(makeRail(`${name}-rail`, innerSign * 1.82, -innerSign, false));
  addShoulders(node, shellMaterial, name, side);

  if (isLeft) {
    addAnalog(node, 0.18, 2.35, `${name}-analog`);
    addDiamond(node, -0.08, -0.25, ["▲", "▶", "▼", "◀"], `${name}-dpad`);
    addUtilityButton(node, 0.18, -3.33, "capture", `${name}-capture`);
    addPlusMinus(node, side, shellMaterial, `${name}-minus`);
  } else {
    addDiamond(node, 0.06, 2.15, ["X", "A", "B", "Y"], `${name}-abxy`);
    addAnalog(node, -0.2, -0.92, `${name}-analog`);
    addUtilityButton(node, -0.2, -3.4, "home", `${name}-home`);
    addPlusMinus(node, side, shellMaterial, `${name}-plus`);
  }

  [-1.8, 1.55].forEach((y, index) => {
    const railButton = rounded(0.16, 0.7, 0.58, 0.07, shellMaterial, `${name}-sl-sr-${index + 1}`, 4);
    railButton.position.set(innerSign * 2.02, y, 0.02);
    node.add(railButton);
  });
  const sync = finish(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 24), M.rubber), `${name}-sync`);
  sync.position.set(innerSign * 2.04, 0, 0.02);
  sync.rotation.z = Math.PI / 2;
  node.add(sync);
  node.add(instancedScrews(`${name}-rear-screws`, [-4.35, 0, 4.2].map((y) => [isLeft ? -0.65 : 0.65, y, -0.88] as [number, number, number])));
  const rearMark = labelAt(node, "NINTENDO", 0, 0.45, -0.88, 1.62, 0.3, 30, isLeft ? "#095b68" : "#6c0a21");
  rearMark.rotation.y = Math.PI;
}

function addConsole(node: THREE.Group) {
  const chassis = rounded(17.3, 10.2, 1.04, 0.32, M.body, "console-chassis", 6);
  node.add(chassis);
  const bezel = rounded(16.88, 9.78, 0.22, 0.25, M.bezel, "console-front-bezel", 6);
  bezel.position.z = 0.5;
  node.add(bezel);
  const screen = rounded(13.55, 7.62, 0.065, 0.1, M.glass, "console-screen-glass", 5);
  screen.position.z = 0.645;
  node.add(screen);
  const reflection = new THREE.Mesh(new THREE.PlaneGeometry(12.7, 1.05), M.glassHighlight);
  reflection.name = "console-screen-reflection";
  reflection.position.set(-0.4, 2.25, 0.681);
  reflection.rotation.z = -0.1;
  node.add(reflection);

  node.add(makeRail("console-left-rail", -8.79, 1, true));
  node.add(makeRail("console-right-rail", 8.79, -1, true));

  const kickstand = rounded(3.35, 8.62, 0.14, 0.22, M.body, "console-kickstand", 5);
  kickstand.position.set(6.55, 0.03, -0.59);
  node.add(kickstand);
  const kickSeam = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 7.95), M.rail);
  kickSeam.name = "console-kickstand-seam";
  kickSeam.position.set(4.84, 0.03, -0.67);
  kickSeam.rotation.y = Math.PI;
  node.add(kickSeam);

  const rearLogo = makeRearBrand();
  rearLogo.position.set(2.3, 0.55, -0.595);
  rearLogo.rotation.y = Math.PI;
  node.add(rearLogo);
  const legal = labelAt(node, "MOD. HAC-001  ·  INPUT 15V  ·  MADE IN CHINA", 0.8, -3.55, -0.59, 7.2, 0.33, 24, "#aab1b4");
  legal.rotation.y = Math.PI;

  const rearVentPositions: Array<[number, number, number]> = [];
  [-3.1, 0.55].forEach((start, groupIndex) => {
    for (let i = 0; i < 12; i += 1) {
      rearVentPositions.push([start + i * 0.235, -4.25, -0.58]);
    }
  });
  node.add(instancedRounded(0.14, 0.075, 0.055, 0.025, M.bezel, "console-rear-vent-array", rearVentPositions));

  node.add(instancedScrews("console-rear-screws", [[-8.0, -4.55, -0.59], [8.0, -4.55, -0.59], [-8.0, 4.55, -0.59], [8.0, 4.55, -0.59]]));

  const usb = rounded(1.0, 0.22, 0.35, 0.09, M.bezel, "console-usb-c-port", 4);
  usb.position.set(0, -5.06, -0.05);
  node.add(usb);
  node.add(instancedRounded(0.12, 0.18, 0.35, 0.035, M.bezel, "console-top-vent", Array.from({ length: 11 }, (_, i) => [-1.15 + i * 0.23, 5.04, -0.08])));
  const audio = cylinder(0.2, 0.22, M.bezel, "console-audio-port", 32);
  audio.position.set(-6.1, 5.03, -0.08);
  audio.rotation.z = Math.PI / 2;
  node.add(audio);
  const power = rounded(0.74, 0.18, 0.35, 0.08, M.bezel, "console-power-button", 4);
  power.position.set(6.35, 5.04, -0.08);
  node.add(power);
}

export function createSwitchModel(): SwitchModelHandles {
  const root = new THREE.Group();
  root.name = "switch-assembly-root";

  const consoleNode = new THREE.Group();
  consoleNode.name = "console-body";
  addConsole(consoleNode);
  root.add(consoleNode);

  const leftNode = new THREE.Group();
  leftNode.name = "joycon-left";
  leftNode.position.set(-10.14, 0, 0.18);
  addJoyCon(leftNode, "left");
  root.add(leftNode);

  const rightNode = new THREE.Group();
  rightNode.name = "joycon-right";
  rightNode.position.set(10.14, 0, 0.18);
  addJoyCon(rightNode, "right");
  root.add(rightNode);

  const leftSocket = new THREE.Object3D();
  leftSocket.name = "console-left-rail-socket";
  leftSocket.position.set(-8.79, 0, 0);
  consoleNode.add(leftSocket);
  const rightSocket = new THREE.Object3D();
  rightSocket.name = "console-right-rail-socket";
  rightSocket.position.set(8.79, 0, 0);
  consoleNode.add(rightSocket);

  const meshes: Record<string, THREE.Mesh> = {};
  root.traverse((object) => {
    if (object instanceof THREE.Mesh && object.name) meshes[object.name] = object;
  });

  root.userData.sculptRuntime = {
    nodes: { root, "console-body": consoleNode, "joycon-left": leftNode, "joycon-right": rightNode },
    meshes,
    sockets: { "console-left-rail": leftSocket, "console-right-rail": rightSocket },
    attachments: {
      left: { parentSocket: "console-left-rail", child: "joycon-left-rail", contactType: "sliding-rail", embedDepth: 0.22, gapTolerance: 0.04 },
      right: { parentSocket: "console-right-rail", child: "joycon-right-rail", contactType: "sliding-rail", embedDepth: 0.22, gapTolerance: 0.04 }
    },
    colliders: {
      console: { type: "box", size: [17.3, 10.2, 1.38] },
      leftJoyCon: { type: "box", size: [3.59, 10.2, 2.25] },
      rightJoyCon: { type: "box", size: [3.59, 10.2, 2.25] }
    },
    destructionGroups: { detachable: [leftNode, rightNode] }
  };

  return {
    root,
    consoleNode,
    leftNode,
    rightNode,
    assembled: { leftX: -10.14, rightX: 10.14 },
    exploded: { leftX: -13.15, rightX: 13.15 }
  };
}
