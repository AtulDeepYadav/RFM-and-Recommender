// Soft, slow particle network behind the app (Three.js).
// Nodes hint at customers, lines at product links. Each live order sends a pulse ring.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useApp } from '../state';

const PALETTE = {
  light: { point: 0x5b8cff, line: 0x7b95c9, pulse: 0x3b6ef5, pointOpacity: 0.5, lineOpacity: 0.16 },
  dark: { point: 0x67e8f9, line: 0x5eead4, pulse: 0x93c5fd, pointOpacity: 0.55, lineOpacity: 0.12 },
};

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,.8)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export default function Background3D() {
  const mount = useRef<HTMLDivElement>(null);
  const { theme } = useApp();
  const themeRef = useRef(theme);
  const applyTheme = useRef<(t: 'light' | 'dark') => void>(() => {});

  useEffect(() => {
    const el = mount.current!;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lowPower = (navigator.hardwareConcurrency ?? 8) <= 4;
    const N = lowPower ? 80 : 140;
    const LINK = 17;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      return; // no WebGL: the plain background colour is fine
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, el.clientWidth / el.clientHeight, 1, 400);
    camera.position.z = 90;

    const pos = new Float32Array(N * 3);
    const vel = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 150;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 90;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 60;
      vel[i * 3] = (Math.random() - 0.5) * 0.05;
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.05;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.03;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pMat = new THREE.PointsMaterial({ size: 2.6, map: dotTexture(), transparent: true, depthWrite: false, sizeAttenuation: true });
    const points = new THREE.Points(pGeo, pMat);
    scene.add(points);

    const maxSeg = N * 8;
    const lPos = new Float32Array(maxSeg * 6);
    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3));
    const lMat = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false });
    const lines = new THREE.LineSegments(lGeo, lMat);
    scene.add(lines);

    const pulses: { mesh: THREE.Mesh; born: number }[] = [];
    const pulseGeo = new THREE.RingGeometry(0.8, 1.2, 40);

    applyTheme.current = (t) => {
      const p = PALETTE[t];
      pMat.color.setHex(p.point); pMat.opacity = p.pointOpacity;
      lMat.color.setHex(p.line); lMat.opacity = p.lineOpacity;
      if (reduced) frame(0);
    };

    const mouse = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      mouse.x = (e.clientX / window.innerWidth - 0.5) * 2;
      mouse.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove);

    const onPulse = () => {
      if (pulses.length > 24) return;
      const i = Math.floor(Math.random() * N);
      const mat = new THREE.MeshBasicMaterial({ color: PALETTE[themeRef.current].pulse, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false });
      const mesh = new THREE.Mesh(pulseGeo, mat);
      mesh.position.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      scene.add(mesh);
      pulses.push({ mesh, born: performance.now() });
    };
    window.addEventListener('order-pulse', onPulse);

    const onResize = () => {
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
      if (reduced) frame(0);
    };
    window.addEventListener('resize', onResize);

    let raf = 0;
    const frame = (t: number) => {
      if (!reduced) {
        for (let i = 0; i < N * 3; i++) pos[i] += vel[i];
        for (let i = 0; i < N; i++) {
          if (Math.abs(pos[i * 3]) > 80) vel[i * 3] *= -1;
          if (Math.abs(pos[i * 3 + 1]) > 50) vel[i * 3 + 1] *= -1;
          if (Math.abs(pos[i * 3 + 2]) > 35) vel[i * 3 + 2] *= -1;
        }
        pGeo.attributes.position.needsUpdate = true;
      }
      let s = 0;
      for (let i = 0; i < N && s < maxSeg; i++) {
        for (let j = i + 1; j < N && s < maxSeg; j++) {
          const dx = pos[i * 3] - pos[j * 3], dy = pos[i * 3 + 1] - pos[j * 3 + 1], dz = pos[i * 3 + 2] - pos[j * 3 + 2];
          if (dx * dx + dy * dy + dz * dz < LINK * LINK) {
            lPos.set([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]], s * 6);
            s++;
          }
        }
      }
      lGeo.setDrawRange(0, s * 2);
      lGeo.attributes.position.needsUpdate = true;

      for (let k = pulses.length - 1; k >= 0; k--) {
        const p = pulses[k];
        const age = (t - p.born) / 1400;
        if (age >= 1) { scene.remove(p.mesh); (p.mesh.material as THREE.Material).dispose(); pulses.splice(k, 1); continue; }
        p.mesh.scale.setScalar(1 + age * 4.5);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - age);
        p.mesh.lookAt(camera.position);
      }

      camera.position.x += (mouse.x * 7 - camera.position.x) * 0.03;
      camera.position.y += (-mouse.y * 5 - camera.position.y) * 0.03;
      camera.lookAt(0, 0, 0);
      scene.rotation.y = reduced ? 0 : Math.sin(t / 40000) * 0.15;
      renderer.render(scene, camera);
    };
    const loop = (t: number) => { frame(t); raf = requestAnimationFrame(loop); };
    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduced) raf = requestAnimationFrame(loop);
    };
    document.addEventListener('visibilitychange', onVis);

    applyTheme.current(themeRef.current);
    if (reduced) frame(0); else raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('order-pulse', onPulse);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
      renderer.dispose(); pGeo.dispose(); lGeo.dispose(); pMat.dispose(); lMat.dispose(); pulseGeo.dispose();
      el.removeChild(renderer.domElement);
    };
  }, []);

  useEffect(() => { themeRef.current = theme; applyTheme.current(theme); }, [theme]);

  return <div ref={mount} aria-hidden className="pointer-events-none fixed inset-0 -z-10" />;
}
