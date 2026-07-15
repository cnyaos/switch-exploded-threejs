import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Boxes, Pause, Play, RotateCcw, ScanLine } from "lucide-react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createSwitchModel } from "./createSwitchModel";
import "./styles.css";

type SceneApi = {
  setExploded: (value: boolean) => void;
  setAutoRotate: (value: boolean) => void;
  reset: () => void;
  dispose: () => void;
};

declare global {
  interface Window {
    __SWITCH_STATS__?: { meshes: number; triangles: number; drawCalls: number; pixelRatio: number };
    __SWITCH_APP_ROOT__?: ReturnType<typeof createRoot>;
  }
}

type ReviewMode = "assembled-front" | "exploded-front" | "front-three-quarter" | "rear-three-quarter" | "rail-close-up" | null;
type LightingMode = "neutral" | "grazing" | "reference";

function createScene(mount: HTMLDivElement, reviewMode: ReviewMode, lightingMode: LightingMode): SceneApi {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setSize(mount.clientWidth, mount.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = lightingMode === "reference" ? 0.88 : lightingMode === "grazing" ? 0.82 : 0.9;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const referenceLighting = lightingMode === "reference";
  scene.background = new THREE.Color(referenceLighting ? 0xc9c6c0 : 0x0c1014);
  scene.fog = new THREE.FogExp2(referenceLighting ? 0xc9c6c0 : 0x0c1014, referenceLighting ? 0.005 : 0.012);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnvironment = new RoomEnvironment();
  const environmentTarget = pmrem.fromScene(roomEnvironment, 0.035);
  scene.environment = environmentTarget.texture;

  const camera = new THREE.PerspectiveCamera(31, mount.clientWidth / mount.clientHeight, 0.1, 140);
  const initialDirection = new THREE.Vector3(0.9, 3.0, 38).normalize();
  const target = new THREE.Vector3(0, !reviewMode && mount.clientWidth < 560 ? 6.1 : -0.15, 0);
  camera.position.copy(target).add(initialDirection.clone().multiplyScalar(38));

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.target.copy(target);
  controls.minDistance = 24;
  controls.maxDistance = 74;
  controls.maxPolarAngle = Math.PI * 0.72;
  controls.minPolarAngle = Math.PI * 0.25;
  controls.autoRotateSpeed = 0.52;

  const model = createSwitchModel();
  const usePortraitPose = () => !reviewMode && mount.clientWidth < 560;
  const applyModelPose = () => {
    model.root.rotation.set(
      -0.045,
      reviewMode === "rear-three-quarter" ? Math.PI - 0.28 : -0.105,
      usePortraitPose() ? -Math.PI / 2 + 0.018 : reviewMode ? 0 : 0.018
    );
    model.root.position.y = usePortraitPose() ? 6.1 : 0;
  };
  applyModelPose();
  scene.add(model.root);

  const stage = new THREE.Mesh(
    new THREE.PlaneGeometry(86, 52),
    new THREE.MeshStandardMaterial({ color: referenceLighting ? 0xb8b4ad : 0x11171c, roughness: 0.92, metalness: 0.04 })
  );
  stage.name = "studio-ground";
  stage.rotation.x = -Math.PI / 2;
  stage.position.y = -6.4;
  stage.receiveShadow = true;
  scene.add(stage);

  const backGlow = new THREE.Mesh(
    new THREE.CircleGeometry(16, 64),
    new THREE.MeshBasicMaterial({ color: referenceLighting ? 0xaaa69f : 0x18242b, transparent: true, opacity: referenceLighting ? 0.25 : 0.7, depthWrite: false })
  );
  backGlow.position.set(0, 0.4, -7);
  scene.add(backGlow);

  const hemiStrength = lightingMode === "grazing" ? 0.26 : referenceLighting ? 0.64 : 0.72;
  scene.add(new THREE.HemisphereLight(referenceLighting ? 0xffffff : 0xbed6df, referenceLighting ? 0x8f8a82 : 0x111419, hemiStrength));
  const key = new THREE.DirectionalLight(referenceLighting ? 0xfff1df : 0xffffff, lightingMode === "grazing" ? 1.9 : referenceLighting ? 1.15 : 1.65);
  key.position.set(lightingMode === "grazing" ? -18 : -10, lightingMode === "grazing" ? 1.8 : 13, lightingMode === "grazing" ? 7 : 18);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -24;
  key.shadow.camera.right = 24;
  key.shadow.camera.top = 17;
  key.shadow.camera.bottom = -17;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const fill = new THREE.DirectionalLight(referenceLighting ? 0xdcecff : 0x7ee7f3, lightingMode === "grazing" ? 0.08 : referenceLighting ? 0.22 : 0.28);
  fill.position.set(-15, 0, 10);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xff5069, lightingMode === "grazing" ? 0.18 : referenceLighting ? 0.25 : 0.42);
  rim.position.set(14, 8, -8);
  scene.add(rim);
  const face = new THREE.DirectionalLight(0xd7edf2, lightingMode === "grazing" ? 0.04 : referenceLighting ? 0.15 : 0.22);
  face.position.set(0, -2, 16);
  scene.add(face);

  let explodeTarget = reviewMode === "exploded-front" || reviewMode === "rail-close-up" ? 1 : 0;
  let explodeAmount = explodeTarget;
  let desiredDistance = 38;
  let frame = 0;

  const fitDistance = (exploded: boolean) => {
    const aspect = Math.max(0.5, mount.clientWidth / Math.max(mount.clientHeight, 1));
    const portrait = usePortraitPose();
    const halfHeight = portrait ? (exploded ? 15.35 : 12.15) : 6.65;
    const halfWidth = portrait ? 6.65 : exploded ? 15.35 : 12.15;
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const verticalDistance = halfHeight / Math.tan(verticalFov / 2);
    const horizontalDistance = halfWidth / (Math.tan(verticalFov / 2) * aspect);
    return Math.max(verticalDistance, horizontalDistance) * 1.08;
  };
  desiredDistance = fitDistance(explodeTarget > 0.5);

  const render = () => {
    explodeAmount = THREE.MathUtils.damp(explodeAmount, explodeTarget, 5.2, 1 / 60);
    const slideOut = THREE.MathUtils.smoothstep(explodeAmount, 0, 0.52);
    const displayOut = THREE.MathUtils.smoothstep(explodeAmount, 0.52, 1);
    const lift = explodeAmount <= 0.52 ? slideOut * 4.35 : (1 - displayOut) * 4.35;
    model.leftNode.position.x = THREE.MathUtils.lerp(model.assembled.leftX, model.exploded.leftX, displayOut);
    model.rightNode.position.x = THREE.MathUtils.lerp(model.assembled.rightX, model.exploded.rightX, displayOut);
    model.leftNode.position.y = lift;
    model.rightNode.position.y = lift;
    model.leftNode.position.z = THREE.MathUtils.lerp(0.18, 0.78, displayOut);
    model.rightNode.position.z = THREE.MathUtils.lerp(0.18, 0.78, displayOut);
    model.leftNode.rotation.y = reviewMode === "rail-close-up" ? -2.28 : THREE.MathUtils.lerp(0, -0.09, displayOut);
    model.rightNode.rotation.y = THREE.MathUtils.lerp(0, 0.09, displayOut);
    stage.position.y = usePortraitPose() ? THREE.MathUtils.lerp(-6.4, -9.55, displayOut) : -6.4;

    const direction = camera.position.clone().sub(controls.target);
    const nextDistance = THREE.MathUtils.damp(direction.length(), desiredDistance, 4.2, 1 / 60);
    if (direction.lengthSq() > 0.0001) camera.position.copy(controls.target).add(direction.normalize().multiplyScalar(nextDistance));

    controls.update();
    renderer.render(scene, camera);
    if (window.__SWITCH_STATS__) window.__SWITCH_STATS__.drawCalls = renderer.info.render.calls;
    frame = requestAnimationFrame(render);
  };
  if (reviewMode === "rail-close-up") {
    controls.target.set(-10.9, 0.35, 0);
    camera.position.set(-11.6, 2.15, 18.5);
    desiredDistance = camera.position.distanceTo(controls.target);
  } else if (reviewMode === "rear-three-quarter") {
    controls.target.set(0, 0, 0);
    camera.position.set(-1.6, 3.2, 39);
  }
  controls.autoRotate = false;
  render();

  let meshCount = 0;
  let triangleCount = 0;
  model.root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    meshCount += 1;
    const geometry = object.geometry;
    triangleCount += geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
  });
  window.__SWITCH_STATS__ = {
    meshes: meshCount,
    triangles: Math.round(triangleCount),
    drawCalls: renderer.info.render.calls,
    pixelRatio: renderer.getPixelRatio()
  };

  const onResize = () => {
    camera.aspect = mount.clientWidth / mount.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    applyModelPose();
    const nextTargetY = usePortraitPose() ? 6.1 : -0.15;
    const targetShift = nextTargetY - controls.target.y;
    controls.target.y = nextTargetY;
    target.y = nextTargetY;
    camera.position.y += targetShift;
    desiredDistance = fitDistance(explodeTarget > 0.5);
  };
  window.addEventListener("resize", onResize);

  return {
    setExploded: (value) => {
      explodeTarget = value ? 1 : 0;
      desiredDistance = fitDistance(value);
    },
    setAutoRotate: (value) => { controls.autoRotate = value; },
    reset: () => {
      controls.target.copy(target);
      camera.position.copy(target).add(initialDirection.clone().multiplyScalar(fitDistance(false)));
      applyModelPose();
      desiredDistance = fitDistance(false);
      controls.update();
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      controls.dispose();
      const disposedMaterials = new Set<THREE.Material>();
      const disposedTextures = new Set<THREE.Texture>();
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        const materialList = Array.isArray(object.material) ? object.material : [object.material];
        materialList.forEach((material) => {
          if (disposedMaterials.has(material)) return;
          Object.values(material).forEach((value) => {
            if (value instanceof THREE.Texture && !disposedTextures.has(value)) {
              value.dispose();
              disposedTextures.add(value);
            }
          });
          material.dispose();
          disposedMaterials.add(material);
        });
      });
      renderer.dispose();
      environmentTarget.dispose();
      roomEnvironment.dispose();
      pmrem.dispose();
      renderer.domElement.remove();
      delete window.__SWITCH_STATS__;
    }
  };
}

function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SceneApi | null>(null);
  const [exploded, setExploded] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const reviewParam = new URLSearchParams(window.location.search).get("review");
  const reviewMode: ReviewMode = ["assembled-front", "exploded-front", "front-three-quarter", "rear-three-quarter", "rail-close-up"].includes(reviewParam ?? "")
    ? reviewParam as ReviewMode
    : null;
  const lightParam = new URLSearchParams(window.location.search).get("light");
  const lightingMode: LightingMode = lightParam === "grazing" || lightParam === "reference" ? lightParam : "neutral";

  useEffect(() => {
    if (!mountRef.current) return;
    const scene = createScene(mountRef.current, reviewMode, lightingMode);
    sceneRef.current = scene;
    return () => scene.dispose();
  }, [reviewMode, lightingMode]);

  const toggleExploded = () => {
    const next = !exploded;
    setExploded(next);
    sceneRef.current?.setExploded(next);
  };

  const toggleAutoRotate = () => {
    const next = !autoRotate;
    setAutoRotate(next);
    sceneRef.current?.setAutoRotate(next);
  };

  const reset = () => {
    setExploded(false);
    setAutoRotate(false);
    sceneRef.current?.setExploded(false);
    sceneRef.current?.setAutoRotate(false);
    sceneRef.current?.reset();
  };

  return (
    <main className={`viewer-shell${reviewMode ? " review-mode" : ""}`}>
      <header className="site-header">
        <div className="brand-mark" aria-hidden="true"><i /><span /><b /></div>
        <div className="brand-copy"><strong>OBJECT / 002</strong><span>THREE-PART HANDHELD</span></div>
        <div className="live-state"><i className={exploded ? "red" : "cyan"} />{exploded ? "EXPLODED" : "ASSEMBLED"}</div>
      </header>

      <aside className="story-panel">
        <div>
          <span className="eyebrow">MULTI-VIEW RECONSTRUCTION</span>
          <h1>拆开，<br />也完整。</h1>
          <p>依据 11 张实拍照片重建。中央显示主机、青色左控制器与红色右控制器均为独立、可装配的程序化部件。</p>
        </div>
        <dl className="spec-grid">
          <div><dt>239 mm</dt><dd>装配宽度</dd></div>
          <div><dt>3 parts</dt><dd>独立部件</dd></div>
          <div><dt>11 views</dt><dd>参考视角</dd></div>
          <div><dt>60 fps</dt><dd>交互目标</dd></div>
        </dl>
        <div className="part-legend" aria-label="部件图例">
          <span><i className="cyan" />L / CONTROL</span>
          <span><i />C / DISPLAY</span>
          <span><i className="red" />R / CONTROL</span>
        </div>
      </aside>

      <section className="stage-shell" aria-label="可交互三维模型">
        <div className="stage-grid" aria-hidden="true" />
        <div className="scene" ref={mountRef} />
        <div className="stage-label top"><ScanLine size={14} /> PROCEDURAL HARD SURFACE</div>
        <div className="stage-label bottom">拖动旋转 · 滚轮缩放</div>
      </section>

      <footer className="control-bar">
        <div className="mode-readout"><span>{exploded ? "02" : "01"}</span><div><b>{exploded ? "分解视图" : "装配视图"}</b><small>{exploded ? "导轨与三个独立部件" : "完整设备比例与控制布局"}</small></div></div>
        <nav className="control-dock" aria-label="3D 模型控制">
          <button type="button" className={exploded ? "active" : ""} onClick={toggleExploded}><Boxes size={17} /><span>{exploded ? "装配设备" : "分解设备"}</span></button>
          <button type="button" className={autoRotate ? "active" : ""} onClick={toggleAutoRotate}>{autoRotate ? <Pause size={17} /> : <Play size={17} />}<span>{autoRotate ? "暂停旋转" : "自动旋转"}</span></button>
          <button type="button" onClick={reset}><RotateCcw size={17} /><span>复位视角</span></button>
        </nav>
      </footer>
    </main>
  );
}

const appRoot = window.__SWITCH_APP_ROOT__ ?? createRoot(document.getElementById("root")!);
window.__SWITCH_APP_ROOT__ = appRoot;
appRoot.render(<App />);
