"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Compass } from "lucide-react";

interface InteractiveEarthGlobeProps {
  className?: string;
  showHUD?: boolean;
  interactive?: boolean;
  showHint?: boolean;
}


export function InteractiveEarthGlobe({
  className = "",
  showHUD = false,
  interactive = true,
  showHint = false,
}: InteractiveEarthGlobeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [telemetry, setTelemetry] = useState({
    lat: "28.6139° N",
    lng: "77.2090° E",
    zoom: "1.00x",
    satellitesTracked: 3,
    orbitPass: "ASCENDING",
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let isVisible = true;
    let animationFrameId: number;

    // 1. Intersection Observer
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

    // 2. Three.js Scene & Camera Setup
    const scene = new THREE.Scene();
    const width = container.clientWidth || 600;
    const height = container.clientHeight || 500;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 1000);
    const initialDistance = 5.8;
    camera.position.set(0, 0, initialDistance);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // Earth Container Group
    const earthGroup = new THREE.Group();
    scene.add(earthGroup);

    // Earth Mesh & Realistic Texture Map
    const textureLoader = new THREE.TextureLoader();
    const earthTexture = textureLoader.load("/mock/earth-night-texture.jpg");
    earthTexture.colorSpace = THREE.SRGBColorSpace;
    earthTexture.minFilter = THREE.LinearMipmapLinearFilter;

    const sphereGeometry = new THREE.SphereGeometry(1.6, 64, 64);
    const earthMaterial = new THREE.MeshStandardMaterial({
      map: earthTexture,
      roughness: 0.65,
      metalness: 0.15,
    });

    const earthMesh = new THREE.Mesh(sphereGeometry, earthMaterial);
    earthMesh.rotation.x = 0.23; // Realistic 23.5 degree axial tilt
    earthGroup.add(earthMesh);

    // Atmosphere Glow Layer
    const atmosphereGeo = new THREE.SphereGeometry(1.64, 48, 48);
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
          float intensity = pow(0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.0);
          gl_FragColor = vec4(0.66, 0.76, 0.71, 1.0) * intensity * 1.5;
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
    });

    const atmosphereMesh = new THREE.Mesh(atmosphereGeo, atmosphereMat);
    earthGroup.add(atmosphereMesh);

    // Lighting
    const dirLight = new THREE.DirectionalLight(0xffffff, 2.5);
    dirLight.position.set(5, 3, 5);
    scene.add(dirLight);

    const ambientLight = new THREE.AmbientLight(0xd7d9d9, 0.85);
    scene.add(ambientLight);

    // Satellite Constellations
    const satellites = [
      { name: "CARTOSAT-3", radius: 2.05, speed: 0.008, angle: 0, tilt: 0.35, color: 0xa8b8a5 },
      { name: "EOS-04 (SAR)", radius: 2.25, speed: 0.005, angle: Math.PI * 0.7, tilt: -0.55, color: 0x7e9a72 },
      { name: "SENTINEL-2", radius: 2.15, speed: 0.0065, angle: Math.PI * 1.4, tilt: 0.75, color: 0xd4a84f },
    ];

    const satNodes: { sat: (typeof satellites)[0]; mesh: THREE.Mesh; orbitGroup: THREE.Group }[] = [];

    satellites.forEach((sat) => {
      const orbitGroup = new THREE.Group();
      orbitGroup.rotation.x = sat.tilt;
      earthGroup.add(orbitGroup);

      // Orbit Line Ring
      const ringGeo = new THREE.RingGeometry(sat.radius - 0.006, sat.radius + 0.006, 64);
      const ringMat = new THREE.MeshBasicMaterial({
        color: sat.color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.22,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI / 2;
      orbitGroup.add(ringMesh);

      // Satellite Box Node
      const boxGeo = new THREE.BoxGeometry(0.045, 0.045, 0.045);
      const boxMat = new THREE.MeshBasicMaterial({ color: sat.color });
      const satMesh = new THREE.Mesh(boxGeo, boxMat);
      orbitGroup.add(satMesh);

      satNodes.push({ sat, mesh: satMesh, orbitGroup });
    });

    // ─────────────────────────────────────────────────────────────
    // Mouse Interaction (Orbit / Drag / Inertia)
    // ─────────────────────────────────────────────────────────────
    let isDragging = false;
    let previousMousePosition = { x: 0, y: 0 };
    const rotationVelocity = { x: 0, y: 0.0018 };


    const onMouseDown = (e: MouseEvent) => {
      if (!interactive) return;
      isDragging = true;
      previousMousePosition = { x: e.clientX, y: e.clientY };
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging || !interactive) return;
      const deltaX = e.clientX - previousMousePosition.x;
      const deltaY = e.clientY - previousMousePosition.y;

      rotationVelocity.x = deltaY * 0.0025;
      rotationVelocity.y = deltaX * 0.0025;

      earthGroup.rotation.y += rotationVelocity.y;
      earthGroup.rotation.x += rotationVelocity.x;

      previousMousePosition = { x: e.clientX, y: e.clientY };

      // Update HUD telemetry
      const latDeg = ((-earthGroup.rotation.x * 180) / Math.PI) % 90;
      const lngDeg = ((earthGroup.rotation.y * 180) / Math.PI) % 180;
      setTelemetry((prev) => ({
        ...prev,
        lat: `${Math.abs(latDeg).toFixed(2)}° ${latDeg >= 0 ? "N" : "S"}`,
        lng: `${Math.abs(lngDeg).toFixed(2)}° ${lngDeg >= 0 ? "E" : "W"}`,
      }));
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      if (!interactive) return;
      e.preventDefault();
      const newZ = camera.position.z + e.deltaY * 0.0035;
      if (newZ >= 3.2 && newZ <= 10.0) {
        camera.position.z = newZ;
        setTelemetry((prev) => ({
          ...prev,
          zoom: `${(initialDistance / newZ).toFixed(2)}x`,
        }));
      }
    };

    const domElem = renderer.domElement;
    domElem.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    domElem.addEventListener("wheel", onWheel, { passive: false });

    // ─────────────────────────────────────────────────────────────
    // Animation Loop
    // ─────────────────────────────────────────────────────────────
    const animate = () => {
      if (!isVisible) {
        animationFrameId = 0;
        return;
      }

      if (!isDragging) {
        earthGroup.rotation.y += 0.0016;
        rotationVelocity.y *= 0.95;
        rotationVelocity.x *= 0.95;
      }

      satNodes.forEach(({ sat, mesh }) => {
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

    // Resize Handler
    let resizeTimer: NodeJS.Timeout;
    const handleResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }, 50);
    };

    window.addEventListener("resize", handleResize, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", handleResize);
      domElem.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      domElem.removeEventListener("wheel", onWheel);

      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      sphereGeometry.dispose();
      earthMaterial.dispose();
      earthTexture.dispose();
      atmosphereGeo.dispose();
      atmosphereMat.dispose();
      renderer.dispose();
    };
  }, [interactive]);

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#101214] select-none ${className}`}>
      <div
        ref={containerRef}
        className={`w-full h-full cursor-grab active:cursor-grabbing ${
          !interactive ? "pointer-events-none" : ""
        }`}
      />

      {/* Real-Time Remote Sensing Telemetry HUD Overlay */}
      {showHUD && (
        <div className="absolute top-3 left-3 pointer-events-none space-y-1.5 z-10">
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-[2px] bg-[#17191C]/85 border border-[#303438] text-[10px] font-mono text-[#A8B8A5] backdrop-blur-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-[#7E9A72] animate-pulse" />
            <span>GEO-CONSTELLATION TRACKING</span>
          </div>

          <div className="p-2 rounded-[2px] bg-[#17191C]/85 border border-[#303438] text-[10px] font-mono text-[#92979A] backdrop-blur-xs space-y-1 min-w-[170px]">
            <div className="flex justify-between">
              <span>LAT:</span>
              <span className="text-[#D7D9D9]">{telemetry.lat}</span>
            </div>
            <div className="flex justify-between">
              <span>LON:</span>
              <span className="text-[#D7D9D9]">{telemetry.lng}</span>
            </div>
            <div className="flex justify-between">
              <span>ZOOM:</span>
              <span className="text-[#A8B8A5]">{telemetry.zoom}</span>
            </div>
            <div className="flex justify-between border-t border-[#303438] pt-1 mt-1 text-[9px]">
              <span>PASS:</span>
              <span className="text-[#7E9A72]">{telemetry.orbitPass}</span>
            </div>
          </div>
        </div>
      )}

      {/* Interaction Hint */}
      {showHint && (
        <div className="absolute bottom-3 right-3 pointer-events-none z-10 flex items-center gap-1.5 px-2 py-1 rounded-[2px] bg-[#17191C]/80 border border-[#303438] text-[9px] font-mono text-[#696E71] backdrop-blur-xs">
          <Compass size={11} className="text-[#A8B8A5]" />
          <span>DRAG TO ROTATE · SCROLL TO ZOOM</span>
        </div>
      )}
    </div>
  );
}
