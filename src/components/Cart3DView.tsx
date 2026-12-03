import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Download, Eye, Layers, Move3d } from 'lucide-react';
import { downloadTextFile, exportCartToOBJ } from '../engine/exporter';
import { BeamMember, CartCalculation } from '../engine/types';

interface Cart3DViewProps {
  calc: CartCalculation;
}

type CameraPreset = 'iso' | 'front' | 'left' | 'top' | 'rear';

interface SceneContext {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  model: THREE.Group;
  framing: { center: THREE.Vector3; span: number } | null;
}

function setCameraPreset({ camera, controls, framing }: SceneContext, preset: CameraPreset) {
  if (!framing) return;
  const { center, span } = framing;
  const dist = span * 1.65;

  switch (preset) {
    case 'iso':
      camera.position.set(center.x - dist * 0.72, center.y + dist * 0.48, center.z + dist * 0.72);
      break;
    case 'front':
      camera.position.set(center.x, center.y, center.z + dist);
      break;
    case 'left':
      camera.position.set(center.x - dist, center.y, center.z);
      break;
    case 'top':
      camera.position.set(center.x, center.y + dist * 1.15, center.z + 0.01);
      break;
    case 'rear':
      camera.position.set(center.x, center.y + 0.2, center.z - dist);
      break;
  }
  controls.target.copy(center);
  controls.update();
}

function toThree(x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x / 1000, y / 1000, -z / 1000);
}

function createLedTexture(cols: number, rows: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle pixel grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 32; i++) {
    const p = (i * 512) / 32;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  // Cabinet seams
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
  ctx.lineWidth = 3;
  for (let c = 0; c <= cols; c++) {
    const x = (c * 512) / cols;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    const y = (r * 512) / rows;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addBeamMesh(
  parent: THREE.Group,
  beam: BeamMember,
  material: THREE.Material,
  edgeMaterial: THREE.LineBasicMaterial,
) {
  const p1 = toThree(beam.start[0], beam.start[1], beam.start[2]);
  const p2 = toThree(beam.end[0], beam.end[1], beam.end[2]);
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  if (len < 0.001) return;

  const geom = new THREE.BoxGeometry(
    beam.sectionW / 1000,
    len,
    beam.sectionD / 1000,
  );
  const mesh = new THREE.Mesh(geom, material);
  mesh.position.copy(p1).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geom), edgeMaterial);
  mesh.add(edges);
  parent.add(mesh);
}

function addCasterMesh(
  parent: THREE.Group,
  xMm: number,
  zMm: number,
  casterHeightMm: number,
  casterRadiusMm: number,
  trailMm: number,
) {
  const grp = new THREE.Group();
  const basePos = toThree(xMm, 0, zMm);
  grp.position.set(basePos.x, 0, basePos.z);

  const wheelRadius = Math.min(0.08, (casterHeightMm * 0.42) / 1000);
  const wheelWidth = 0.042;
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.2 });
  const forkMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.7 });

  // Top plate
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.11), forkMat);
  plate.position.y = casterHeightMm / 1000 - 0.007;
  grp.add(plate);

  // Fork stem offset by trail
  const trailM = trailMm / 1000;
  const fork = new THREE.Mesh(new THREE.BoxGeometry(0.055, casterHeightMm / 1000 - wheelRadius, 0.04), forkMat);
  fork.position.set(0, (casterHeightMm / 1000 + wheelRadius) / 2, -trailM * 0.5);
  grp.add(fork);

  // Wheel cylinder
  const wheelGeom = new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 24);
  wheelGeom.rotateZ(Math.PI / 2);
  const wheel = new THREE.Mesh(wheelGeom, wheelMat);
  wheel.position.set(0, wheelRadius, -trailM);
  wheel.castShadow = true;
  grp.add(wheel);

  // Subtle swivel circle on floor
  const ringGeom = new THREE.RingGeometry(
    casterRadiusMm / 1000 - 0.004,
    casterRadiusMm / 1000,
    32,
  );
  ringGeom.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(
    ringGeom,
    new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
  );
  ring.position.y = 0.003;
  grp.add(ring);

  parent.add(grp);
}

function addLevelingFootMesh(parent: THREE.Group, xMm: number, zMm: number, topYMm: number) {
  const grp = new THREE.Group();
  const p = toThree(xMm, 0, zMm);
  grp.position.set(p.x, 0, p.z);

  const padMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.3 });

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.022, 20), padMat);
  pad.position.y = 0.011;
  pad.castShadow = true;
  grp.add(pad);

  const rodH = Math.max(0.06, topYMm / 1000 - 0.022);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, rodH, 12), rodMat);
  rod.position.y = 0.022 + rodH / 2;
  grp.add(rod);

  parent.add(grp);
}

export const Cart3DView: React.FC<Cart3DViewProps> = ({ calc }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneCtxRef = useRef<SceneContext | null>(null);

  const [showCounterweight, setShowCounterweight] = useState(true);
  const [showStability, setShowStability] = useState(true);
  const [showLoads, setShowLoads] = useState(true);
  const [showGlass, setShowGlass] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 540;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf1f5f9);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 50);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;

    // Lights
    const hemi = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 0.9);
    scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.25);
    dirLight.position.set(3.5, 6.5, 4.5);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 20;
    dirLight.shadow.camera.left = -4;
    dirLight.shadow.camera.right = 4;
    dirLight.shadow.camera.top = 4;
    dirLight.shadow.camera.bottom = -4;
    scene.add(dirLight);

    const model = new THREE.Group();
    scene.add(model);
    sceneCtxRef.current = { camera, controls, model, framing: null };

    let animId = requestAnimationFrame(animate);
    function animate() {
      controls.update();
      renderer.render(scene, camera);
      animId = requestAnimationFrame(animate);
    }

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 10 && h > 10) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    ro.observe(container);

    return () => {
      sceneCtxRef.current = null;
      cancelAnimationFrame(animId);
      ro.disconnect();
      controls.dispose();
      dirLight.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const { model } = ctx;

    // Floor & grid
    const floorSize = Math.max(8, Math.ceil(Math.max(calc.geometry.totalWidthMm, calc.geometry.totalDepthMm) / 1000) * 2.5);
    const grid = new THREE.GridHelper(floorSize, Math.round(floorSize * 2), 0x94a3b8, 0xdbeafe);
    model.add(grid);

    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(floorSize, floorSize),
      new THREE.ShadowMaterial({ opacity: 0.14 }),
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    model.add(floorMesh);

    // Cart group
    const cartGroup = new THREE.Group();
    model.add(cartGroup);

    const { input, geometry, rolling, operating } = calc;

    // Frame materials
    const frameColor = geometry.profile.material === 'aluminum' ? 0xd1d5db : 0x475569;
    const frameMat = new THREE.MeshStandardMaterial({
      color: frameColor,
      metalness: 0.65,
      roughness: 0.35,
    });
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.55 });

    for (const beam of geometry.beams) {
      addBeamMesh(cartGroup, beam, frameMat, edgeMat);
    }

    // LED Screen
    const screenCenter = toThree(
      0,
      input.screenBottomMm + input.screenHeightMm / 2,
      input.screenDepthMm / 2,
    );
    const ledTexture = createLedTexture(geometry.cabinetCols, geometry.cabinetRows);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.3 });
    const frontMat = new THREE.MeshStandardMaterial({
      map: ledTexture,
      roughness: 0.35,
      metalness: 0.1,
    });
    // BoxGeometry faces: +x, -x, +y, -y, +z (front!), -z
    const screenGeom = new THREE.BoxGeometry(
      input.screenWidthMm / 1000,
      input.screenHeightMm / 1000,
      input.screenDepthMm / 1000,
    );
    const screenMesh = new THREE.Mesh(screenGeom, [
      bodyMat,
      bodyMat,
      bodyMat,
      bodyMat,
      frontMat,
      bodyMat,
    ]);
    screenMesh.position.copy(screenCenter);
    screenMesh.castShadow = true;
    screenMesh.receiveShadow = true;
    screenMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(screenGeom), new THREE.LineBasicMaterial({ color: 0x0f172a })));
    cartGroup.add(screenMesh);

    // Casters
    const wheelPts: Array<[number, number]> = [
      [-geometry.wheelWidthMm / 2, geometry.wheelFrontMm],
      [geometry.wheelWidthMm / 2, geometry.wheelFrontMm],
      [-geometry.wheelWidthMm / 2, geometry.wheelRearMm],
      [geometry.wheelWidthMm / 2, geometry.wheelRearMm],
    ];
    for (const [wx, wz] of wheelPts) {
      addCasterMesh(
        cartGroup,
        wx,
        wz,
        input.casterHeightMm,
        input.casterRadiusMm,
        input.casterTrailMm,
      );
    }

    // Leveling feet
    if (input.useLevelingFeet) {
      const footPts: Array<[number, number]> = [
        [-geometry.footWidthMm / 2, geometry.footFrontMm],
        [geometry.footWidthMm / 2, geometry.footFrontMm],
        [-geometry.footWidthMm / 2, geometry.footRearMm],
        [geometry.footWidthMm / 2, geometry.footRearMm],
      ];
      for (const [fx, fz] of footPts) {
        addLevelingFootMesh(cartGroup, fx, fz, geometry.baseCenterYMm);
      }
    }

    // Counterweight cassette tray (always part of frame)
    const trayY = geometry.baseCenterYMm + geometry.profile.sectionD / 2 + 12;
    const trayGeom = new THREE.BoxGeometry(
      geometry.cwCassetteWidthMm / 1000,
      0.024,
      geometry.cwCassetteDepthMm / 1000,
    );
    const trayMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 });
    const trayMesh = new THREE.Mesh(trayGeom, trayMat);
    trayMesh.position.copy(toThree(0, trayY, geometry.cwZMm));
    trayMesh.castShadow = true;
    cartGroup.add(trayMesh);

    // Counterweight ballast blocks (toggled via showCounterweight)
    if (showCounterweight && operating.cwBlocksCount > 0) {
      const blockMat = new THREE.MeshStandardMaterial({
        color: 0x1e3a5f,
        metalness: 0.45,
        roughness: 0.5,
      });
      const cols = Math.min(8, Math.max(1, operating.cwBlocksCount));
      const blockW = (geometry.cwCassetteWidthMm - 40) / cols;
      const blockH = 190;
      const blockD = geometry.cwCassetteDepthMm - 40;
      for (let i = 0; i < operating.cwBlocksCount; i++) {
        const col = i % cols;
        const layer = Math.floor(i / cols);
        const bx = -((cols - 1) * blockW) / 2 + col * blockW;
        const by = trayY + 12 + blockH / 2 + layer * (blockH + 6);
        const bGeom = new THREE.BoxGeometry((blockW - 6) / 1000, blockH / 1000, blockD / 1000);
        const bMesh = new THREE.Mesh(bGeom, blockMat);
        bMesh.position.copy(toThree(bx, by, geometry.cwZMm));
        bMesh.castShadow = true;
        bMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(bGeom), new THREE.LineBasicMaterial({ color: 0x0f172a })));
        cartGroup.add(bMesh);
      }
    }

    // Stability polygon + CG marker
    if (showStability) {
      const zMin = showCounterweight ? operating.parkFrontZMm : rolling.supportZFrontMm;
      const zMax = showCounterweight ? operating.parkRearZMm : rolling.supportZRearMm;
      const halfW = showCounterweight ? operating.parkHalfWidthMm : rolling.supportHalfWidthMm;
      const isOk = showCounterweight ? operating.pass : rolling.pass;
      const polyColor = isOk ? 0x16a34a : 0xdc2626;

      const polyW = (2 * halfW) / 1000;
      const polyD = Math.max(0.05, (zMax - zMin) / 1000);
      const polyCenter = toThree(0, 8, (zMin + zMax) / 2);

      const polyGeom = new THREE.PlaneGeometry(polyW, polyD);
      polyGeom.rotateX(-Math.PI / 2);
      const polyMesh = new THREE.Mesh(
        polyGeom,
        new THREE.MeshBasicMaterial({
          color: polyColor,
          transparent: true,
          opacity: 0.18,
          side: THREE.DoubleSide,
        }),
      );
      polyMesh.position.copy(polyCenter);
      cartGroup.add(polyMesh);

      const polyOutline = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(polyW, 0.004, polyD)),
        new THREE.LineBasicMaterial({ color: polyColor }),
      );
      polyOutline.position.copy(polyCenter);
      cartGroup.add(polyOutline);

      // CG sphere and plumb line
      const cg = showCounterweight ? operating.loadedCgMm : rolling.cgMm;
      const cgPos = toThree(cg[0], cg[1], cg[2]);
      const cgSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 20, 20),
        new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.4 }),
      );
      cgSphere.position.copy(cgPos);
      cartGroup.add(cgSphere);

      const dropGeom = new THREE.BufferGeometry().setFromPoints([
        cgPos,
        new THREE.Vector3(cgPos.x, 0.01, cgPos.z),
      ]);
      const dropLine = new THREE.Line(
        dropGeom,
        new THREE.LineDashedMaterial({ color: 0xf97316, dashSize: 0.08, gapSize: 0.05 }),
      );
      dropLine.computeLineDistances();
      cartGroup.add(dropLine);

      const floorDot = new THREE.Mesh(
        new THREE.CircleGeometry(0.055, 20),
        new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide }),
      );
      floorDot.rotation.x = -Math.PI / 2;
      floorDot.position.set(cgPos.x, 0.014, cgPos.z);
      cartGroup.add(floorDot);
    }

    // Load vectors
    if (showLoads) {
      if (operating.windForceFrontN > 1) {
        const yWind = input.screenBottomMm + input.screenHeightMm / 2;
        const arrowLen = Math.min(1.2, 0.45 + operating.windForceFrontN / 2000);
        const start = toThree(0, yWind, input.screenDepthMm + 950);
        const dir = new THREE.Vector3(0, 0, 1); // pushing forward (+Z_three = -Z_eng)
        const arrow = new THREE.ArrowHelper(dir, start, arrowLen, 0xdc2626, 0.16, 0.1);
        cartGroup.add(arrow);
      }
      if (operating.pushForceN > 1) {
        const start = toThree(0, input.pushHeightMm, input.screenDepthMm + 850);
        const dir = new THREE.Vector3(0, 0, 1);
        const arrow = new THREE.ArrowHelper(dir, start, 0.7, 0xe11d48, 0.15, 0.09);
        cartGroup.add(arrow);
      }
    }

    // Glass wall plane in glass mode
    if (input.baseMode === 'glass' && showGlass) {
      const glassW = Math.max(3.0, geometry.totalWidthMm / 1000 + 0.8);
      const glassH = Math.max(3.0, geometry.totalHeightMm / 1000 + 0.5);
      const glassGeom = new THREE.PlaneGeometry(glassW, glassH);
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.18,
        roughness: 0.1,
        side: THREE.DoubleSide,
      });
      const glassMesh = new THREE.Mesh(glassGeom, glassMat);
      glassMesh.position.copy(toThree(0, glassH * 1000 * 0.5, -input.glassGapMm));
      cartGroup.add(glassMesh);
    }

    // Refresh the framing for explicit presets without moving the current view.
    const needsInitialView = ctx.framing === null;
    const center = toThree(
      0,
      geometry.totalHeightMm * 0.45,
      (geometry.frontMostMm + geometry.rearMostMm) * 0.5,
    );
    const span = Math.max(
      geometry.totalWidthMm / 1000,
      geometry.totalDepthMm / 1000,
      geometry.totalHeightMm / 1000,
    );
    ctx.framing = { center, span };
    if (needsInitialView) setCameraPreset(ctx, 'iso');

    return () => {
      ledTexture.dispose();
      model.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      model.clear();
    };
  }, [calc, showCounterweight, showStability, showLoads, showGlass]);

  const handleExportObj = () => {
    const obj = exportCartToOBJ(calc);
    downloadTextFile(
      `telega-${calc.input.screenWidthMm}x${calc.input.screenHeightMm}.obj`,
      obj,
      'text/plain;charset=utf-8',
    );
  };

  return (
    <div className="relative flex-1 min-h-[420px] h-full bg-slate-100 rounded-lg border border-slate-200 overflow-hidden">
      <div ref={containerRef} className="w-full h-full min-h-[420px]" />

      {/* Top-left Mode & Overlays toolbar */}
      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-md bg-white/95 backdrop-blur shadow-sm border border-slate-200 p-0.5">
          <button
            type="button"
            onClick={() => setShowCounterweight(true)}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
              showCounterweight
                ? 'bg-sky-600 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            С противовесом ({calc.operating.cwActualKg} кг)
          </button>
          <button
            type="button"
            onClick={() => setShowCounterweight(false)}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
              !showCounterweight
                ? 'bg-amber-600 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Перекатывание (без балласта)
          </button>
        </div>

        <div className="inline-flex items-center gap-1 rounded-md bg-white/95 backdrop-blur shadow-sm border border-slate-200 px-2 py-1">
          <button
            type="button"
            onClick={() => setShowStability(!showStability)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${
              showStability ? 'bg-emerald-50 text-emerald-700 font-medium' : 'text-slate-500'
            }`}
          >
            <Layers className="w-3.5 h-3.5" /> ЦТ и полигон
          </button>
          <button
            type="button"
            onClick={() => setShowLoads(!showLoads)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${
              showLoads ? 'bg-rose-50 text-rose-700 font-medium' : 'text-slate-500'
            }`}
          >
            <Move3d className="w-3.5 h-3.5" /> Нагрузки
          </button>
          {calc.input.baseMode === 'glass' && (
            <button
              type="button"
              onClick={() => setShowGlass(!showGlass)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${
                showGlass ? 'bg-sky-50 text-sky-700 font-medium' : 'text-slate-500'
              }`}
            >
              <Eye className="w-3.5 h-3.5" /> Стекло
            </button>
          )}
        </div>
      </div>

      {/* Top-right Export OBJ */}
      <div className="absolute top-3 right-3">
        <button
          type="button"
          onClick={handleExportObj}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/95 backdrop-blur shadow-sm border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Download className="w-3.5 h-3.5 text-sky-600" />
          Экспорт 3D (.OBJ)
        </button>
      </div>

      {/* Bottom-left Camera presets */}
      <div className="absolute bottom-3 left-3 flex flex-wrap gap-1 rounded-md bg-white/95 backdrop-blur shadow-sm border border-slate-200 p-1">
        {(
          [
            ['iso', 'Изометрия'],
            ['front', 'Спереди'],
            ['left', 'Слева'],
            ['top', 'Сверху'],
            ['rear', 'Сзади'],
          ] as Array<[CameraPreset, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              const ctx = sceneCtxRef.current;
              if (ctx) setCameraPreset(ctx, id);
            }}
            className="px-2.5 py-1 rounded text-xs text-slate-700 hover:bg-slate-100 font-medium"
          >
            {label}
          </button>
        ))}
      </div>

      {/* Bottom-right legend */}
      <div className="absolute bottom-3 right-3 rounded-md bg-white/90 backdrop-blur border border-slate-200 px-3 py-1.5 text-[11px] text-slate-600 flex items-center gap-3">
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" /> ЦТ ({showCounterweight ? 'с балластом' : 'без балласта'})
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/40 border border-emerald-600 inline-block" /> Полигон опоры
        </span>
      </div>
    </div>
  );
};
