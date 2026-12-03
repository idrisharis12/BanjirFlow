// Three.js scene manager for BanjirFlow — imperative core with a small API so
// React stays thin (same pattern that worked for Pasang3D's ExplodedViewer).

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  GRID,
  Z_SCALE,
  CELL_KM,
  elevationAt,
  waterDepthAt,
  corridorDistance,
} from "../terrain/heightfield";
import { LANDMARKS, PLACES, type Place } from "../data/places";

export interface ViewportState {
  waterLevelMsl: number; // metres above mean sea level
  rainIntensity: number; // 0..1
  timeOfDay: number; // 0..1 (0 = midnight)
  look: "tactical" | "hacker" | "paper";
  pinId: string | null;
  cameraTarget: { x: number; y: number };
  cameraZoom: number; // meters of view span
}

export class Viewport3D {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private terrainMesh!: THREE.Mesh;
  private waterMesh!: THREE.Mesh;
  private rainPoints!: THREE.Points;
  private sun!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private pinMarker!: THREE.Group;
  private disposed = false;

  private rainVel: Float32Array = new Float32Array(0);
  private gridWater: Float32Array;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x0f1a2b, 60, 400);

    this.camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / container.clientHeight,
      0.1,
      2000
    );
    this.camera.position.set(40, 60, 80);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.49;

    // Lights (item 25: sky cycle drives these)
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x2a3442, 0.8);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 1.2);
    this.sun.position.set(50, 80, 30);
    this.scene.add(this.sun);

    this.buildTerrain();
    this.buildWater();
    this.buildRain();
    this.buildLandmarks();
    this.buildPinMarker();

    this.gridWater = new Float32Array(GRID * GRID);

    window.addEventListener("resize", this.onResize);
    this.animate();
  }

  private onResize = () => {
    if (this.disposed || !this.container) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  // ---- Terrain -----------------------------------------------------------

  private buildTerrain() {
    const geo = new THREE.PlaneGeometry(GRID, GRID, GRID - 1, GRID - 1);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const land = new THREE.Color(0x2f4a35);
    const low = new THREE.Color(0x51715a);
    const peak = new THREE.Color(0x8fa0a8);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + GRID / 2;
      const y = pos.getZ(i) + GRID / 2; // plane rotated: z = grid y
      const e = elevationAt(x, y);
      pos.setY(i, (e / 100) * Z_SCALE);
      const t = Math.min(1, e / 100);
      const c = land.clone().lerp(low, Math.min(1, t * 1.4));
      if (e > 60) c.lerp(peak, (e - 60) / 60);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.terrainMesh = new THREE.Mesh(geo, mat);
    this.scene.add(this.terrainMesh);
  }

  // ---- Water (item 7: depth-varying plane over terrain) -------------------

  private buildWater() {
    const geo = new THREE.PlaneGeometry(GRID, GRID, GRID - 1, GRID - 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshPhongMaterial({
      color: 0x2f8fd6,
      transparent: true,
      opacity: 0.75,
      shininess: 90,
      specular: 0x9fd8ff,
    });
    this.waterMesh = new THREE.Mesh(geo, mat);
    this.waterMesh.position.y = -50; // hidden until water level set
    this.scene.add(this.waterMesh);
  }

  private updateWater(levelMsl: number) {
    const geo = this.waterMesh.geometry as THREE.PlaneGeometry;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    let any = false;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + GRID / 2;
      const y = pos.getZ(i) + GRID / 2;
      const d = waterDepthAt(x, y, levelMsl);
      this.gridWater[i] = d;
      if (d > 0.01) {
        any = true;
        pos.setY(i, ((levelMsl - d / 2) / 100) * Z_SCALE + 0.05);
      } else {
        pos.setY(i, -50);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    this.waterMesh.visible = any;
  }

  // ---- Rain (item 6) ------------------------------------------------------

  private buildRain() {
    const N = 3000;
    const pos = new Float32Array(N * 3);
    this.rainVel = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = Math.random() * GRID;
      pos[i * 3 + 1] = Math.random() * 80;
      pos[i * 3 + 2] = Math.random() * GRID;
      this.rainVel[i] = 40 + Math.random() * 30;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xa8d8ff,
      size: 0.35,
      transparent: true,
      opacity: 0.7,
      sizeAttenuation: true,
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);
  }

  private updateRain(dt: number, intensity: number) {
    if (intensity <= 0.01) {
      this.rainPoints.visible = false;
      return;
    }
    this.rainPoints.visible = true;
    const mat = this.rainPoints.material as THREE.PointsMaterial;
    mat.opacity = Math.min(0.85, 0.25 + intensity * 0.6);
    const pos = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const n = Math.floor(arr.length / 3 * Math.min(1, intensity));
    for (let i = 0; i < n; i++) {
      arr[i * 3 + 1] -= this.rainVel[i] * dt;
      if (arr[i * 3 + 1] < 0) {
        arr[i * 3 + 1] = 80;
        arr[i * 3] = Math.random() * GRID;
        arr[i * 3 + 2] = Math.random() * GRID;
      }
    }
    pos.needsUpdate = true;
  }

  // ---- Landmarks (item 3) -------------------------------------------------

  private buildLandmarks() {
    for (const lm of LANDMARKS) {
      const g = new THREE.Group();
      const h = (lm.height / 100) * Z_SCALE * 0.4;
      const e = elevationAt(lm.gx, lm.gy);
      const base = (e / 100) * Z_SCALE;
      switch (lm.shape) {
        case "tower-pair": {
          for (const off of [-0.8, 0.8]) {
            const tower = new THREE.Mesh(
              new THREE.CylinderGeometry(0.5, 0.8, h, 8),
              new THREE.MeshLambertMaterial({ color: lm.color })
            );
            tower.position.set(off, base + h / 2, 0);
            g.add(tower);
            const bridge = new THREE.Mesh(
              new THREE.BoxGeometry(1.8, 0.8, 0.6),
              new THREE.MeshLambertMaterial({ color: lm.color })
            );
            bridge.position.set(0, base + h * 0.58, 0);
            g.add(bridge);
          }
          break;
        }
        case "tower": {
          const tower = new THREE.Mesh(
            new THREE.CylinderGeometry(0.4, 1.0, h, 10),
            new THREE.MeshLambertMaterial({ color: lm.color })
          );
          tower.position.set(0, base + h / 2, 0);
          g.add(tower);
          break;
        }
        case "cave": {
          const hill = new THREE.Mesh(
            new THREE.ConeGeometry(4, h, 7),
            new THREE.MeshLambertMaterial({ color: lm.color })
          );
          hill.position.set(0, base + h / 2, 0);
          g.add(hill);
          break;
        }
        case "dome": {
          const dome = new THREE.Mesh(
            new THREE.SphereGeometry(2.5, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
            new THREE.MeshLambertMaterial({ color: lm.color })
          );
          dome.position.set(0, base, 0);
          g.add(dome);
          const minaret1 = new THREE.Mesh(
            new THREE.CylinderGeometry(0.25, 0.25, h, 6),
            new THREE.MeshLambertMaterial({ color: 0xdde7f0 })
          );
          minaret1.position.set(2.2, base + h / 2, 2.2);
          g.add(minaret1);
          const minaret2 = minaret1.clone();
          minaret2.position.set(-2.2, base + h / 2, 2.2);
          g.add(minaret2);
          break;
        }
        case "block": {
          const block = new THREE.Mesh(
            new THREE.BoxGeometry(4, h, 3),
            new THREE.MeshLambertMaterial({ color: lm.color })
          );
          block.position.set(0, base + h / 2, 0);
          g.add(block);
          break;
        }
      }
      g.position.x = lm.gx - GRID / 2;
      g.position.z = lm.gy - GRID / 2;
      this.scene.add(g);
    }
  }

  // ---- Pin marker ---------------------------------------------------------

  private buildPinMarker() {
    this.pinMarker = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 6, 8),
      new THREE.MeshBasicMaterial({ color: 0xff5d5d })
    );
    pole.position.y = 3;
    this.pinMarker.add(pole);
    const head = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.1),
      new THREE.MeshBasicMaterial({ color: 0xff5d5d })
    );
    head.position.y = 6.5;
    this.pinMarker.add(head);
    // Doorstep breach ring (turns red when water over doorstep)
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.8, 0.22, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0x3ddc97, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.name = "breachRing";
    this.pinMarker.add(ring);
    this.scene.add(this.pinMarker);
  }

  private updatePin(place: Place | null, depth: number, doorstep: number) {
    if (!place) {
      this.pinMarker.visible = false;
      return;
    }
    this.pinMarker.visible = true;
    this.pinMarker.position.set(
      place.gx - GRID / 2,
      (place.elevation / 100) * Z_SCALE,
      place.gy - GRID / 2
    );
    const ring = this.pinMarker.getObjectByName("breachRing") as THREE.Mesh;
    const breached = depth > doorstep;
    (ring.material as THREE.MeshBasicMaterial).color.setHex(breached ? 0xff5d5d : 0x3ddc97);
  }

  // ---- Sky cycle (item 25) ------------------------------------------------

  private updateSky(timeOfDay: number) {
    // dawn ~0.25, day ~0.5, dusk ~0.75, storm handled by fog/rain
    const dayness = Math.sin(Math.PI * Math.min(1, Math.max(0, (timeOfDay - 0.15) / 0.7)));
    const skyDay = new THREE.Color(0x87b8e8);
    const skyDawn = new THREE.Color(0xe8a06a);
    const skyNight = new THREE.Color(0x0d1424);
    const dawn = Math.exp(-Math.pow((timeOfDay - 0.27) / 0.05, 2));
    const sky = skyNight.clone().lerp(skyDay, dayness).lerp(skyDawn, dawn * 0.6);
    (this.scene.background as THREE.Color) = this.scene.background as THREE.Color ?? new THREE.Color();
    (this.scene.background as THREE.Color).copy(sky);
    (this.scene.fog as THREE.Fog).color.copy(sky);
    this.hemi.intensity = 0.15 + dayness * 0.8;
    this.sun.intensity = 0.05 + dayness * 1.4;
    const angle = timeOfDay * Math.PI * 2 - Math.PI / 2;
    this.sun.position.set(Math.cos(angle) * 100, Math.max(5, Math.sin(angle) * 100), 30);
  }

  // ---- Public API ---------------------------------------------------------

  setState(s: ViewportState) {
    this.updateWater(s.waterLevelMsl);
    this.rainIntensity = s.rainIntensity; // animated per-frame in animate()
    const place = PLACES.find((p) => p.id === s.pinId) ?? null;
    const { dist } = place
      ? corridorDistance(place.gx, place.gy)
      : { dist: Infinity };
    void dist;
    const depth = place ? waterDepthAt(place.gx, place.gy, s.waterLevelMsl) : 0;
    this.updatePin(place, depth, place?.doorstep ?? 0);
    this.updateSky(s.timeOfDay);
    this.applyLook(s.look, s.rainIntensity);
    // Camera focus: ease toward target
    const tx = s.cameraTarget.x - GRID / 2;
    const tz = s.cameraTarget.y - GRID / 2;
    this.controls.target.lerp(new THREE.Vector3(tx, 0, tz), 0.12);
    const span = Math.max(8, s.cameraZoom);
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    const desired = new THREE.Vector3(tx, 0, tz).add(dir.multiplyScalar(span * 0.9)).setY(span * 0.7);
    this.camera.position.lerp(desired, 0.06);
  }

  private applyLook(look: string, rain: number) {
    const water = this.waterMesh.material as THREE.MeshPhongMaterial;
    if (look === "hacker") {
      water.color.setHex(0x00e5a0);
      water.opacity = 0.55;
      (this.scene.fog as THREE.Fog).near = rain > 0.5 ? 30 : 50;
    } else if (look === "paper") {
      water.color.setHex(0x9ec1d8);
      water.opacity = 0.6;
      (this.scene.fog as THREE.Fog).near = 80;
    } else {
      water.color.setHex(0x2f8fd6);
      water.opacity = 0.75;
      (this.scene.fog as THREE.Fog).near = rain > 0.5 ? 35 : 60;
    }
  }

  /** Elevation profile from pin toward its PPS (items 26/41 source data). */
  elevationProfile(place: Place, steps = 24): Array<{ km: number; elev: number }> {
    const out: Array<{ km: number; elev: number }> = [];
    const rad = (place.ppsBearing * Math.PI) / 180;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * place.ppsDistanceKm / CELL_KM;
      const x = place.gx + Math.sin(rad) * t;
      const y = place.gy + Math.cos(rad) * t;
      out.push({ km: (i / steps) * place.ppsDistanceKm, elev: elevationAt(x, y) });
    }
    return out;
  }

  private animate = () => {
    if (this.disposed) return;
    requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, (performance.now() - this.lastFrame) / 1000);
    this.lastFrame = performance.now();
    this.controls.update();
    this.updateRain(dt, this.rainIntensity);
    this.renderer.render(this.scene, this.camera);
  };

  private lastFrame = performance.now();
  private rainIntensity = 0;

  dispose() {
    this.disposed = true;
    window.removeEventListener("resize", this.onResize);
    this.controls.dispose();
    this.renderer.dispose();
    this.container.removeChild(this.renderer.domElement);
  }
}
