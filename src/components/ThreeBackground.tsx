import { useEffect, useRef } from "react";
import * as THREE from "three";

/**
 * Fondo 3D sutil para el panel de administración.
 * Instancia propia, paleta azul del CMS, respeta prefers-reduced-motion,
 * pausa al ocultar la pestaña y tolera la pérdida de contexto WebGL.
 */
export function ThreeBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      55,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    camera.position.z = 16;

    const count = 130;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const palette = [
      new THREE.Color(0x0f3d91),
      new THREE.Color(0x5b7fd6),
      new THREE.Color(0x9aa8c7),
    ];

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * 28;
      positions[i3 + 1] = (Math.random() - 0.5) * 20;
      positions[i3 + 2] = (Math.random() - 0.5) * 12;
      speeds[i] = 0.0012 + Math.random() * 0.0021;

      const c = palette[i % palette.length];
      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 0.11,
      vertexColors: true,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf: number | null = null;
    let lost = false;

    const renderOnce = () => {
      if (!lost) renderer.render(scene, camera);
    };

    const animate = () => {
      if (lost || document.hidden || reduced.matches) {
        raf = null;
        return;
      }

      const attr = geometry.getAttribute("position") as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < count; i++) {
        const idx = i * 3 + 1;
        arr[idx] += speeds[i];
        if (arr[idx] > 10) arr[idx] = -10;
      }
      attr.needsUpdate = true;

      points.rotation.y += 0.0003;
      renderer.render(scene, camera);
      raf = window.requestAnimationFrame(animate);
    };

    const start = () => {
      if (reduced.matches || document.hidden || lost) {
        renderOnce();
        return;
      }
      if (raf === null) raf = window.requestAnimationFrame(animate);
    };

    const stop = () => {
      if (raf !== null) {
        window.cancelAnimationFrame(raf);
        raf = null;
      }
    };

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      renderOnce();
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    const onContextLost = (event: Event) => {
      event.preventDefault();
      lost = true;
      stop();
    };

    const onContextRestored = () => {
      lost = false;
      start();
    };

    const onReducedChange = () => {
      if (reduced.matches) {
        stop();
        renderOnce();
      } else {
        start();
      }
    };

    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);
    reduced.addEventListener("change", onReducedChange);

    start();

    return () => {
      stop();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      reduced.removeEventListener("change", onReducedChange);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} className="three-admin-bg" aria-hidden="true" />;
}
