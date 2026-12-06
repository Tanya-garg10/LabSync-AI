import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const HeroInstrument3D: React.FC<{ className?: string }> = ({ className = '' }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = container.clientWidth || 520;
    const height = container.clientHeight || 480;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(4.2, 2.8, 5.4);
    camera.lookAt(0, 0.45, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // 3-Point Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xa5b4fc, 0x0f172a, 0.7);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.2);
    keyLight.position.set(5, 7, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x84cc16, 1.8);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);

    const violetFill = new THREE.PointLight(0x6366f1, 2.4, 12);
    violetFill.position.set(-2.2, 1.5, 2.5);
    scene.add(violetFill);

    // Composite Multi-Part Confocal Optical Instrument Assembly
    const apparatus = new THREE.Group();
    scene.add(apparatus);

    const brushedTitanium = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.85,
      roughness: 0.24,
    });
    const darkAnodized = new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.65,
      roughness: 0.45,
    });
    const chromeAlloy = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.95,
      roughness: 0.14,
    });
    const limeEmissive = new THREE.MeshStandardMaterial({
      color: 0x84cc16,
      emissive: 0x84cc16,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.1,
    });
    const violetEmissive = new THREE.MeshStandardMaterial({
      color: 0x6366f1,
      emissive: 0x6366f1,
      emissiveIntensity: 1.3,
      roughness: 0.2,
      metalness: 0.2,
    });
    const opticalGlass = new THREE.MeshPhysicalMaterial({
      color: 0xc7d2fe,
      metalness: 0.05,
      roughness: 0.08,
      transparent: true,
      opacity: 0.45,
      clearcoat: 1.0,
    });

    // 1. Optical Anti-Vibration Base Plinth
    const baseGeo = new THREE.CylinderGeometry(1.75, 1.9, 0.24, 48);
    const baseMesh = new THREE.Mesh(baseGeo, darkAnodized);
    baseMesh.position.y = -0.88;
    apparatus.add(baseMesh);

    // Base Neon Telemetry Ring
    const baseRingGeo = new THREE.TorusGeometry(1.78, 0.025, 16, 64);
    const baseRing = new THREE.Mesh(baseRingGeo, limeEmissive);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = -0.75;
    apparatus.add(baseRing);

    // 2. Vertical C-Arm Gantry Spine
    const spineGeo = new THREE.BoxGeometry(0.42, 2.35, 0.56);
    const spineMesh = new THREE.Mesh(spineGeo, brushedTitanium);
    spineMesh.position.set(-0.92, 0.35, 0);
    apparatus.add(spineMesh);

    const topArmGeo = new THREE.BoxGeometry(1.35, 0.32, 0.48);
    const topArm = new THREE.Mesh(topArmGeo, brushedTitanium);
    topArm.position.set(-0.42, 1.45, 0);
    apparatus.add(topArm);

    // 3. Precision Motorized X-Y Sample Stage
    const stageGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.12, 36);
    const stageMesh = new THREE.Mesh(stageGeo, darkAnodized);
    stageMesh.position.set(0.15, -0.22, 0);
    apparatus.add(stageMesh);

    // Specimen Glass Slide
    const slideGeo = new THREE.BoxGeometry(0.92, 0.04, 0.54);
    const slideMesh = new THREE.Mesh(slideGeo, opticalGlass);
    slideMesh.position.set(0.15, -0.13, 0);
    apparatus.add(slideMesh);

    // 4. Revolving Multi-Objective Turret (LatheGeometry + 3 Objective Barrels)
    const turretGroup = new THREE.Group();
    turretGroup.position.set(0.15, 0.85, 0);
    apparatus.add(turretGroup);

    const turretPoints = [
      new THREE.Vector2(0.05, 0.35),
      new THREE.Vector2(0.55, 0.32),
      new THREE.Vector2(0.62, 0.05),
      new THREE.Vector2(0.45, -0.04),
      new THREE.Vector2(0.05, -0.04),
    ];
    const turretBody = new THREE.Mesh(new THREE.LatheGeometry(turretPoints, 32), chromeAlloy);
    turretGroup.add(turretBody);

    for (let i = 0; i < 3; i += 1) {
      const angle = (i * Math.PI * 2) / 3;
      const lensGroup = new THREE.Group();
      lensGroup.position.set(Math.cos(angle) * 0.34, -0.26, Math.sin(angle) * 0.34);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.42, 24), darkAnodized);
      lensGroup.add(barrel);

      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.105, 0.015, 12, 24),
        i === 0 ? limeEmissive : violetEmissive
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.y = -0.12;
      lensGroup.add(collar);

      turretGroup.add(lensGroup);
    }

    // 5. Excitation Laser Beam & Sensor Head
    const sensorHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.52, 24),
      darkAnodized
    );
    sensorHead.position.set(0.15, 1.82, 0);
    apparatus.add(sensorHead);

    const laserBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.06, 0.72, 16),
      limeEmissive
    );
    laserBeam.position.set(0.15, 0.25, 0);
    apparatus.add(laserBeam);

    // 6. Floating Orbital Calibration Rings & Molecular Nodes
    const orbitGroup = new THREE.Group();
    orbitGroup.position.set(0.1, 0.45, 0);
    apparatus.add(orbitGroup);

    const outerOrbit = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.012, 12, 80),
      violetEmissive
    );
    outerOrbit.rotation.x = Math.PI / 2.6;
    outerOrbit.rotation.y = 0.35;
    orbitGroup.add(outerOrbit);

    const innerOrbit = new THREE.Mesh(
      new THREE.TorusGeometry(1.65, 0.01, 12, 72),
      limeEmissive
    );
    innerOrbit.rotation.x = -Math.PI / 3;
    innerOrbit.rotation.z = 0.4;
    orbitGroup.add(innerOrbit);

    const nodeGeo = new THREE.SphereGeometry(0.055, 16, 16);
    const orbitalNodes: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i += 1) {
      const node = new THREE.Mesh(nodeGeo, i % 2 === 0 ? limeEmissive : violetEmissive);
      orbitalNodes.push(node);
      orbitGroup.add(node);
    }

    // Pointer interactive tilt
    let pointerX = 0;
    let pointerY = 0;
    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    container.addEventListener('pointermove', handlePointerMove);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const updateScene = (elapsed: number, dt: number) => {
      const targetRotY = elapsed * 0.25 + pointerX * 0.45;
      const targetRotX = pointerY * 0.2;
      apparatus.rotation.y = THREE.MathUtils.damp(apparatus.rotation.y, targetRotY, 4, dt);
      apparatus.rotation.x = THREE.MathUtils.damp(apparatus.rotation.x, targetRotX, 4, dt);
      apparatus.position.y = Math.sin(elapsed * 1.4) * 0.08;

      turretGroup.rotation.y = elapsed * 0.4;
      outerOrbit.rotation.z = elapsed * 0.25;
      innerOrbit.rotation.y = -elapsed * 0.35;

      orbitalNodes.forEach((node, idx) => {
        const a = elapsed * 0.7 + (idx * Math.PI * 2) / orbitalNodes.length;
        const rad = idx % 2 === 0 ? 2.15 : 1.65;
        node.position.set(Math.cos(a) * rad, Math.sin(a * 1.5) * 0.55, Math.sin(a) * rad);
      });
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 8);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.1, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      updateScene(elapsed, dt);
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      container.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className={`w-full h-full min-h-[400px] lg:min-h-[500px] cursor-grab active:cursor-grabbing ${className}`}
      aria-label="Interactive 3D scientific optical instrument model"
    />
  );
};
