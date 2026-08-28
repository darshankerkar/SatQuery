"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

export function RotatingEarth({ className }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let isVisible = true;
    let animationFrameId: number;

    // 1. Intersection Observer to Pause Rendering When Scrolled Out of View
    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible && !animationFrameId) {
          animate();
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    // 2. Scene, Camera, High-Performance WebGL Renderer
    const scene = new THREE.Scene();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 600;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 1000);
    camera.position.set(0, 0, 6.2);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
      precision: "mediump", // Performance optimization
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); // Capped for butter-smooth frame rates
    container.appendChild(renderer.domElement);

    // Group to position Earth offset to the right on desktop
    const earthGroup = new THREE.Group();
    const isDesktop = width > 1024;
    earthGroup.position.set(isDesktop ? 1.4 : 0, 0, 0);
    scene.add(earthGroup);

    // Earth Sphere Geometry & Texture Map
    const textureLoader = new THREE.TextureLoader();
    const earthTexture = textureLoader.load("/mock/earth-night-texture.jpg");
    earthTexture.colorSpace = THREE.SRGBColorSpace;
    earthTexture.generateMipmaps = true;
    earthTexture.minFilter = THREE.LinearMipmapLinearFilter;

    const geometry = new THREE.SphereGeometry(1.5, 48, 48); // Optimized polycount
    const material = new THREE.MeshStandardMaterial({
      map: earthTexture,
      roughness: 0.7,
      metalness: 0.1,
    });

    const earthMesh = new THREE.Mesh(geometry, material);
    earthMesh.rotation.x = 0.22;
    earthGroup.add(earthMesh);

    // Atmosphere Glow Layer
    const atmosphereGeo = new THREE.SphereGeometry(1.53, 36, 36);
    const atmosphereMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.65 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.2);
          gl_FragColor = vec4(0.65, 0.75, 0.70, 1.0) * intensity * 1.6;
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
    });

    const atmosphereMesh = new THREE.Mesh(atmosphereGeo, atmosphereMat);
    earthGroup.add(atmosphereMesh);

    // Lighting
    const dirLight = new THREE.DirectionalLight(0xffffff, 2.8);
    dirLight.position.set(5, 2, 4);
    scene.add(dirLight);

    const ambientLight = new THREE.AmbientLight(0xd7d9d9, 0.9);
    scene.add(ambientLight);

    // Orbiting Satellites
    const satellites = [
      { name: "CARTOSAT-3 · ISRO", radius: 1.85, speed: 0.009, angle: 0, tilt: 0.35, color: 0xa8b8a5 },
      { name: "EOS-04 (SAR)", radius: 2.05, speed: 0.006, angle: Math.PI * 0.7, tilt: -0.55, color: 0x7e9a72 },
      { name: "SENTINEL-2 MSI", radius: 1.95, speed: 0.0075, angle: Math.PI * 1.4, tilt: 0.75, color: 0xd4a84f },
    ];

    const satMeshes: { sat: (typeof satellites)[0]; mesh: THREE.Mesh; orbitGroup: THREE.Group }[] = [];

    satellites.forEach((sat) => {
      const orbitGroup = new THREE.Group();
      orbitGroup.rotation.x = sat.tilt;
      earthGroup.add(orbitGroup);

      // Orbit Line Ring
      const ringGeo = new THREE.RingGeometry(sat.radius - 0.008, sat.radius + 0.008, 48);
      const ringMat = new THREE.MeshBasicMaterial({
        color: sat.color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.18,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI / 2;
      orbitGroup.add(ringMesh);

      // Satellite Box Node
      const boxGeo = new THREE.BoxGeometry(0.04, 0.04, 0.04);
      const boxMat = new THREE.MeshBasicMaterial({ color: sat.color });
      const satMesh = new THREE.Mesh(boxGeo, boxMat);
      orbitGroup.add(satMesh);

      satMeshes.push({ sat, mesh: satMesh, orbitGroup });
    });

    // 3. High Performance 60FPS Loop with Idle Pause
    const animate = () => {
      if (!isVisible) {
        animationFrameId = 0;
        return;
      }

      earthMesh.rotation.y += 0.0022;

      satMeshes.forEach(({ sat, mesh }) => {
        sat.angle += sat.speed;
        mesh.position.set(
          Math.cos(sat.angle) * sat.radius,
          0,
          Math.sin(sat.angle) * sat.radius
        );
      });

      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    // 4. Throttled Resize Handler
    let resizeTimeout: NodeJS.Timeout;
    const handleResize = () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => {
        if (!container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);

        const desktop = w > 1024;
        earthGroup.position.set(desktop ? 1.4 : 0, 0, 0);
      }, 50);
    };

    window.addEventListener("resize", handleResize, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", handleResize);
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      geometry.dispose();
      material.dispose();
      earthTexture.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`w-full h-full pointer-events-none ${className}`}
      style={{ overflow: "hidden" }}
    />
  );
}
