import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ThreeArchetype, MaterialFinish, CameraPreset } from '../types/presentation';
import { Eye, EyeOff, RotateCw, Sparkles, Box, Layers } from 'lucide-react';

interface ThreeCanvasProps {
  archetype: ThreeArchetype;
  materialFinish: MaterialFinish;
  cameraPreset: CameraPreset;
  animationSpeed?: number;
  wireframe?: boolean;
  explodedAmount?: number;
  interactive?: boolean;
  onExplodedChange?: (val: number) => void;
  onMaterialChange?: (mat: MaterialFinish) => void;
  onCameraChange?: (cam: CameraPreset) => void;
  compactControls?: boolean;
}

// Module-level reusable math instances to prevent GC churn
const _camTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3(0, 0, 0);

export const ThreeCanvas: React.FC<ThreeCanvasProps> = ({
  archetype,
  materialFinish,
  cameraPreset,
  animationSpeed = 0.8,
  wireframe = false,
  explodedAmount = 0,
  interactive = true,
  onExplodedChange,
  onMaterialChange,
  onCameraChange,
  compactControls = false,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);

  const propsRef = useRef({
    archetype,
    materialFinish,
    cameraPreset,
    animationSpeed,
    wireframe,
    explodedAmount,
    interactive,
  });

  useEffect(() => {
    propsRef.current = {
      archetype,
      materialFinish,
      cameraPreset,
      animationSpeed,
      wireframe,
      explodedAmount,
      interactive,
    };
  }, [archetype, materialFinish, cameraPreset, animationSpeed, wireframe, explodedAmount, interactive]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL guard
    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(0, 1.0, 5.2);

    // Procedural Studio Environment Reflection
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // Soft Studio Lighting (Warm diffused daylight & soft peach fill)
    const ambientLight = new THREE.HemisphereLight(0xfffbeb, 0xf3efe6, 0.9);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffedd5, 2.2);
    keyLight.position.set(3.5, 4.5, 3.5);
    keyLight.castShadow = !isSoftwareGl;
    if (keyLight.castShadow) {
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 14;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const softFill = new THREE.DirectionalLight(0xfdf2f8, 1.2);
    softFill.position.set(-3, 2.5, -2);
    scene.add(softFill);

    // Soft diffused contact shadow grounding plane
    const shadowGeo = new THREE.PlaneGeometry(7, 7);
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d')!;
    const grad = sCtx.createRadialGradient(64, 64, 5, 64, 64, 60);
    grad.addColorStop(0, 'rgba(120, 113, 108, 0.35)');
    grad.addColorStop(0.5, 'rgba(120, 113, 108, 0.12)');
    grad.addColorStop(1, 'rgba(120, 113, 108, 0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 128, 128);

    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    shadowTex.colorSpace = THREE.SRGBColorSpace;
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = -1.25;
    scene.add(shadowMesh);

    // Soft PBR Material Generator with gentle tones
    const createSoftPbrMaterial = (matName: MaterialFinish, wire: boolean) => {
      let color = 0xf5eedc;
      let metalness = 0.3;
      let roughness = 0.25;
      let clearcoat = 0.8;
      let transmission = 0.1;

      switch (matName) {
        case 'rose-quartz':
          color = 0xfbcfe8; // soft pastel blush
          metalness = 0.15;
          roughness = 0.18;
          clearcoat = 1.0;
          transmission = isSoftwareGl ? 0 : 0.25;
          break;
        case 'sage':
          color = 0xa7d7c5; // soft eucalyptus
          metalness = 0.2;
          roughness = 0.28;
          clearcoat = 0.7;
          break;
        case 'alabaster':
          color = 0xfdfaf2; // warm milk cream
          metalness = 0.08;
          roughness = 0.22;
          clearcoat = 0.9;
          break;
        case 'pearl':
          color = 0xede9fe; // soft iridescent lilac/pearl
          metalness = 0.45;
          roughness = 0.15;
          clearcoat = 1.0;
          break;
        case 'terracotta':
          color = 0xf8b4a6; // warm peach blush terracotta
          metalness = 0.1;
          roughness = 0.35;
          clearcoat = 0.6;
          break;
        case 'champagne':
        default:
          color = 0xf6e5cb; // soft champagne silk
          metalness = 0.35;
          roughness = 0.22;
          clearcoat = 0.85;
          break;
      }

      return new THREE.MeshPhysicalMaterial({
        color,
        metalness,
        roughness,
        clearcoat,
        clearcoatRoughness: 0.1,
        transmission,
        wireframe: wire,
      });
    };

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);

    const subParts: { [key: string]: THREE.Object3D | THREE.Object3D[] } = {};

    // Build Soft, Organic 3D Archetypes (3 to 12 distinct components)
    const buildModel = (type: ThreeArchetype, matFinish: MaterialFinish, wire: boolean) => {
      while (modelGroup.children.length > 0) {
        const obj = modelGroup.children[0];
        modelGroup.remove(obj);
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
      }
      Object.keys(subParts).forEach((k) => delete subParts[k]);

      const primaryMat = createSoftPbrMaterial(matFinish, wire);
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0.05,
        roughness: 0.1,
        transmission: isSoftwareGl ? 0 : 0.8,
        transparent: true,
        opacity: 0.7,
        ior: 1.45,
      });
      const accentMat = new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        metalness: 0.5,
        roughness: 0.2,
      });

      if (type === 'sculpted-ribbon') {
        // Continuous organic mobius torus ribbon
        const ribbonGeo = new THREE.TorusKnotGeometry(0.95, 0.22, 128, 32, 2, 3);
        const ribbonMesh = new THREE.Mesh(ribbonGeo, primaryMat);
        ribbonMesh.castShadow = !isSoftwareGl;
        modelGroup.add(ribbonMesh);
        subParts['ribbon'] = ribbonMesh;

        // Inner glowing pearl sphere
        const pearlGeo = new THREE.SphereGeometry(0.42, 32, 32);
        const pearlMesh = new THREE.Mesh(pearlGeo, accentMat);
        modelGroup.add(pearlMesh);
        subParts['pearl'] = pearlMesh;

        // Soft outer halo ring
        const haloGeo = new THREE.TorusGeometry(1.6, 0.02, 16, 64);
        const haloMesh = new THREE.Mesh(haloGeo, glassMat);
        modelGroup.add(haloMesh);
        subParts['halo'] = haloMesh;
      } else if (type === 'organic-bloom') {
        // Sculpted blooming petals
        const petalCount = 6;
        const petals: THREE.Mesh[] = [];
        for (let i = 0; i < petalCount; i++) {
          const petalGeo = new THREE.ConeGeometry(0.45, 1.2, 16);
          petalGeo.rotateX(Math.PI / 4);
          const petalMesh = new THREE.Mesh(petalGeo, primaryMat);
          const angle = (i / petalCount) * Math.PI * 2;
          petalMesh.position.set(Math.cos(angle) * 0.45, 0, Math.sin(angle) * 0.45);
          petalMesh.rotation.y = -angle;
          petalMesh.castShadow = !isSoftwareGl;
          modelGroup.add(petalMesh);
          petals.push(petalMesh);
        }
        subParts['petals'] = petals;

        // Core central bud
        const budGeo = new THREE.DodecahedronGeometry(0.35, 1);
        const budMesh = new THREE.Mesh(budGeo, accentMat);
        modelGroup.add(budMesh);
        subParts['bud'] = budMesh;

        // Surrounding orbital nodes
        const nodes: THREE.Mesh[] = [];
        for (let i = 0; i < 3; i++) {
          const nGeo = new THREE.SphereGeometry(0.1, 16, 16);
          const nMesh = new THREE.Mesh(nGeo, glassMat);
          modelGroup.add(nMesh);
          nodes.push(nMesh);
        }
        subParts['nodes'] = nodes;
      } else if (type === 'serene-arch') {
        // Modernist architectural soft arches
        const archCount = 3;
        const arches: THREE.Mesh[] = [];
        for (let i = 0; i < archCount; i++) {
          const archGeo = new THREE.TorusGeometry(0.7 + i * 0.35, 0.08, 16, 64, Math.PI);
          const archMesh = new THREE.Mesh(archGeo, i === 1 ? primaryMat : accentMat);
          archMesh.rotation.z = Math.PI;
          archMesh.position.set(0, (i - 1) * 0.25, (i - 1) * 0.3);
          archMesh.castShadow = !isSoftwareGl;
          modelGroup.add(archMesh);
          arches.push(archMesh);
        }
        subParts['arches'] = arches;

        // Pedestal base
        const baseGeo = new THREE.CylinderGeometry(1.4, 1.5, 0.1, 32);
        const baseMesh = new THREE.Mesh(baseGeo, glassMat);
        baseMesh.position.y = -0.9;
        modelGroup.add(baseMesh);
      } else if (type === 'crystalline-gem') {
        // Softly faceted rose quartz/champagne gem
        const gemGeo = new THREE.IcosahedronGeometry(0.9, 1);
        const gemMesh = new THREE.Mesh(gemGeo, primaryMat);
        gemMesh.castShadow = !isSoftwareGl;
        modelGroup.add(gemMesh);
        subParts['gem'] = gemMesh;

        // Dual delicate orbital floating rings
        const r1Geo = new THREE.TorusGeometry(1.4, 0.02, 16, 64);
        const r1Mesh = new THREE.Mesh(r1Geo, accentMat);
        modelGroup.add(r1Mesh);
        subParts['ring1'] = r1Mesh;

        const r2Geo = new THREE.TorusGeometry(1.6, 0.015, 16, 64);
        const r2Mesh = new THREE.Mesh(r2Geo, glassMat);
        r2Mesh.rotation.x = Math.PI / 3;
        modelGroup.add(r2Mesh);
        subParts['ring2'] = r2Mesh;
      } else if (type === 'harmony-globe') {
        // Soft pearl sphere with planetary rings
        const sphereGeo = new THREE.SphereGeometry(1.0, 32, 32);
        const sphereMesh = new THREE.Mesh(sphereGeo, primaryMat);
        sphereMesh.castShadow = !isSoftwareGl;
        modelGroup.add(sphereMesh);
        subParts['sphere'] = sphereMesh;

        const ringGeo = new THREE.RingGeometry(1.3, 1.8, 64);
        const ringMat = new THREE.MeshStandardMaterial({
          color: 0xffedd5,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.6,
          metalness: 0.2,
          roughness: 0.3,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = Math.PI / 2.5;
        modelGroup.add(ringMesh);
        subParts['ring'] = ringMesh;
      } else {
        // Fluid Wave / Torus Ribbon
        const waveGeo = new THREE.TorusGeometry(1.0, 0.28, 24, 64);
        const waveMesh = new THREE.Mesh(waveGeo, primaryMat);
        waveMesh.castShadow = !isSoftwareGl;
        modelGroup.add(waveMesh);
        subParts['wave'] = waveMesh;
      }
    };

    buildModel(propsRef.current.archetype, propsRef.current.materialFinish, propsRef.current.wireframe);

    let activeArchetype = propsRef.current.archetype;
    let activeMaterial = propsRef.current.materialFinish;
    let activeWireframe = propsRef.current.wireframe;

    // Mouse drag interaction
    let isDragging = false;
    let prevMouseX = 0;
    let prevMouseY = 0;
    let targetRotY = 0;
    let targetRotX = 0;

    const onPointerDown = (e: MouseEvent) => {
      if (!propsRef.current.interactive) return;
      isDragging = true;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
    };

    const onPointerMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const deltaX = e.clientX - prevMouseX;
      const deltaY = e.clientY - prevMouseY;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;

      targetRotY += deltaX * 0.007;
      targetRotX = Math.max(-Math.PI / 4, Math.min(Math.PI / 4, targetRotX + deltaY * 0.007));
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    renderer.domElement.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);

    // Touch support for mobile/tablet
    const onTouchStart = (e: TouchEvent) => {
      if (!propsRef.current.interactive || e.touches.length === 0) return;
      isDragging = true;
      prevMouseX = e.touches[0].clientX;
      prevMouseY = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!isDragging || e.touches.length === 0) return;
      const deltaX = e.touches[0].clientX - prevMouseX;
      const deltaY = e.touches[0].clientY - prevMouseY;
      prevMouseX = e.touches[0].clientX;
      prevMouseY = e.touches[0].clientY;

      targetRotY += deltaX * 0.007;
      targetRotX = Math.max(-Math.PI / 4, Math.min(Math.PI / 4, targetRotX + deltaY * 0.007));
    };

    const onTouchEnd = () => {
      isDragging = false;
    };

    renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd);

    const getCameraCoords = (preset: CameraPreset) => {
      switch (preset) {
        case 'isometric':
          return { x: 2.8, y: 2.4, z: 3.8 };
        case 'front':
          return { x: 0, y: 0.1, z: 4.6 };
        case 'top-down':
          return { x: 0, y: 4.8, z: 1.5 };
        case 'cinematic':
        default:
          return { x: 1.6, y: 1.1, z: 4.8 };
      }
    };

    const clock = new THREE.Clock();
    let animFrameId = 0;

    const renderLoop = () => {
      const delta = Math.min(clock.getDelta(), 0.1);
      const time = clock.getElapsedTime();
      const speed = propsRef.current.animationSpeed;

      if (
        propsRef.current.archetype !== activeArchetype ||
        propsRef.current.materialFinish !== activeMaterial ||
        propsRef.current.wireframe !== activeWireframe
      ) {
        activeArchetype = propsRef.current.archetype;
        activeMaterial = propsRef.current.materialFinish;
        activeWireframe = propsRef.current.wireframe;
        buildModel(activeArchetype, activeMaterial, activeWireframe);
      }

      const targetCoords = getCameraCoords(propsRef.current.cameraPreset);
      _camTarget.set(targetCoords.x, targetCoords.y, targetCoords.z);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTarget.x, 3.2, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTarget.y, 3.2, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTarget.z, 3.2, delta);
      camera.lookAt(_lookTarget);

      // Gentle unhurried organic rotation
      if (!isDragging) {
        targetRotY += 0.2 * speed * delta;
      }
      modelGroup.rotation.y = THREE.MathUtils.damp(modelGroup.rotation.y, targetRotY, 4.5, delta);
      modelGroup.rotation.x = THREE.MathUtils.damp(modelGroup.rotation.x, targetRotX, 4.5, delta);

      const explode = propsRef.current.explodedAmount;
      const petals = subParts['petals'];
      if (Array.isArray(petals)) {
        const totalPetals = petals.length;
        petals.forEach((petal, i) => {
          const angle = (i / totalPetals) * Math.PI * 2;
          const dist = 0.45 + explode * 0.8;
          petal.position.x = Math.cos(angle) * dist;
          petal.position.z = Math.sin(angle) * dist;
        });
      }
      if (subParts['halo']) {
        (subParts['halo'] as THREE.Mesh).rotation.z = time * 0.3 * speed;
      }
      if (subParts['ring1']) {
        (subParts['ring1'] as THREE.Mesh).rotation.y = time * 0.4 * speed;
      }

      renderer.render(scene, camera);
      animFrameId = requestAnimationFrame(renderLoop);
    };

    animFrameId = requestAnimationFrame(renderLoop);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width: newWidth, height: newHeight } = entry.contentRect;
        if (newWidth > 0 && newHeight > 0) {
          camera.aspect = newWidth / newHeight;
          camera.updateProjectionMatrix();
          renderer.setSize(newWidth, newHeight);
        }
      }
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(animFrameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
      renderer.domElement.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      envTexture.dispose();
    };
  }, []);

  return (
    <div className="relative w-full h-full select-none overflow-hidden">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Floating Soft Badge */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/70 border border-stone-200/80 backdrop-blur-md shadow-sm pointer-events-none">
        <Sparkles className="w-3.5 h-3.5 text-amber-600" />
        <span className="text-xs font-serif italic text-stone-700 capitalize">
          3D {archetype.replace('-', ' ')}
        </span>
      </div>

      {/* Unified Soft Bottom Dock */}
      {!compactControls && (
        <div
          className={`absolute bottom-4 left-1/2 -translate-x-1/2 z-20 transition-all duration-300 ease-in-out ${
            controlsCollapsed ? 'translate-y-14 opacity-70 hover:opacity-100' : 'translate-y-0 opacity-100'
          }`}
          style={{ maxWidth: 'min(720px, 92vw)' }}
        >
          <div className="flex justify-center -mb-px">
            <button
              onClick={() => setControlsCollapsed(!controlsCollapsed)}
              className="flex items-center gap-1.5 px-3 py-1 text-[11px] font-sans font-medium text-stone-600 bg-white/80 border border-b-0 border-stone-200/80 rounded-t-xl shadow-sm hover:text-stone-800 transition-colors"
            >
              {controlsCollapsed ? (
                <>
                  <Eye className="w-3 h-3 text-amber-600" /> <span>Show 3D Settings</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3 h-3 text-stone-400" /> <span>Zen View</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 bg-white/85 border border-stone-200/90 rounded-2xl shadow-xl backdrop-blur-md text-xs text-stone-700">
            {/* Camera Presets */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-sans font-medium text-stone-500 mr-1 flex items-center gap-1">
                <RotateCw className="w-3 h-3 text-stone-400" /> View:
              </span>
              {(['cinematic', 'isometric', 'front', 'top-down'] as CameraPreset[]).map((cam) => (
                <button
                  key={cam}
                  onClick={() => onCameraChange?.(cam)}
                  className={`px-2.5 py-1 rounded-lg text-xs capitalize transition-all ${
                    cameraPreset === cam
                      ? 'bg-amber-100 text-amber-900 border border-amber-300 font-semibold shadow-xs'
                      : 'bg-stone-100 hover:bg-stone-200 text-stone-600'
                  }`}
                >
                  {cam}
                </button>
              ))}
            </div>

            {/* Material Swatches in Soft Colors */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-sans font-medium text-stone-500 mr-1 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-500" /> Shade:
              </span>
              {(['champagne', 'rose-quartz', 'sage', 'alabaster', 'pearl', 'terracotta'] as MaterialFinish[]).map(
                (mat) => (
                  <button
                    key={mat}
                    onClick={() => onMaterialChange?.(mat)}
                    className={`w-5 h-5 rounded-full border shadow-xs transition-transform ${
                      materialFinish === mat
                        ? 'scale-125 border-stone-800 ring-2 ring-amber-300'
                        : 'border-stone-300 hover:scale-110'
                    }`}
                    style={{
                      backgroundColor:
                        mat === 'champagne'
                          ? '#f5dfbb'
                          : mat === 'rose-quartz'
                          ? '#fbcfe8'
                          : mat === 'sage'
                          ? '#a7d7c5'
                          : mat === 'alabaster'
                          ? '#fdfaf2'
                          : mat === 'pearl'
                          ? '#ede9fe'
                          : '#f8b4a6',
                    }}
                    title={mat}
                  />
                )
              )}
            </div>

            {/* Exploded View Slider */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-sans font-medium text-stone-500 flex items-center gap-1">
                <Layers className="w-3 h-3 text-stone-400" /> Depth:
              </span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={explodedAmount}
                onChange={(e) => onExplodedChange?.(parseFloat(e.target.value))}
                className="w-18 h-1.5 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
