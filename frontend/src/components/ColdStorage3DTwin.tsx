import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import { cn, num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { SCENE_COLORS } from "../lib/sceneColors";
import { useAppState } from "../state/store";

const BAYS = 10;
const LEVELS = 4;
const ROWS = 3;
const TOTAL = BAYS * LEVELS * ROWS;
const SHARES = { trader: 0.45, owner: 0.3232, farmer: 0.2268 };

type SlotKind = "trader" | "owner" | "farmerBooked" | "farmerOpen";

const COLORS = SCENE_COLORS.slots;

/** Assign rack slots front-row-first so the smallholder (amber) share faces the viewer. */
function slotKinds(openShareOfFarmer: number): SlotKind[] {
  const farmer = Math.round(TOTAL * SHARES.farmer);
  const owner = Math.round(TOTAL * SHARES.owner);
  const open = Math.round(farmer * openShareOfFarmer);
  const kinds: SlotKind[] = [
    ...Array<SlotKind>(open).fill("farmerOpen"),
    ...Array<SlotKind>(farmer - open).fill("farmerBooked"),
    ...Array<SlotKind>(owner).fill("owner"),
  ];
  while (kinds.length < TOTAL) kinds.push("trader");
  return kinds;
}

const COPY = {
  en: {
    scene: "The racks in this chamber, in 3D", drag: "Drag to turn it. The colours show whose space it is.",
    trader: (p: string) => `Traders, ${p}`, owner: (p: string) => `Store owner, ${p}`, farmer: (p: string) => `Farmers, ${p}`, open: (t: string) => `, ${t} t open in the store`,
  },
  bn: {
    scene: "থ্রিডিতে এই চেম্বারের তাক", drag: "টেনে ঘুরিয়ে দেখুন। কোন রঙের জায়গা কার, নিচে লেখা আছে।",
    trader: (p: string) => `ব্যবসায়ী, ${p}`, owner: (p: string) => `হিমাগারের মালিক, ${p}`, farmer: (p: string) => `কৃষক, ${p}`, open: (t: string) => `, হিমাগারে খালি ${t} টন`,
  },
};

/** The racks of the chamber in view, coloured by whose space it is, and red while the chamber is in trouble. */
export function ColdStorage3DTwin() {
  const c = useCopy(COPY);
  const mountRef = useRef<HTMLDivElement>(null);
  const lang = useAppState((s) => s.lang);
  const quota = useAppState((s) => s.quota);
  const alarm = useAppState((s) => s.chamberAlarm);
  const pulse = useAppState((s) => s.reservationPulse);
  const focus = useAppState((s) => s.focusChamber);

  const facility = useMemo(() => quota?.facilities.find((f) => f.facility_id === focus.facilityId) ?? quota?.facilities[0], [quota, focus]);
  const openShare = facility && facility.farmer_quota_mt > 0 ? facility.open_smallholder_quota_mt / facility.farmer_quota_mt : 0.33;
  const sceneApi = useRef<{ setAlarm: (on: boolean) => void; pulse: () => void; setKinds: (kinds: SlotKind[]) => void } | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));   // phones: fewer pixels to shade, still sharp enough
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(SCENE_COLORS.obsidian, 16, 34);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(9.5, 7, 11);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    // Spin only when the visitor has not asked for reduced motion; follows a change of the setting while mounted.
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => { controls.autoRotate = !reduceMotion.matches; };
    syncMotion();
    reduceMotion.addEventListener("change", syncMotion);
    controls.autoRotateSpeed = 0.6;
    controls.maxPolarAngle = Math.PI / 2.05;
    controls.minDistance = 7;
    controls.maxDistance = 22;
    controls.target.set(0, 1.4, 0);

    scene.add(new THREE.HemisphereLight(SCENE_COLORS.skyLight, SCENE_COLORS.obsidian, 0.95));
    const key = new THREE.DirectionalLight(SCENE_COLORS.keyLight, 1.1);
    key.position.set(6, 10, 6);
    scene.add(key);
    const chamberLight = new THREE.PointLight(SCENE_COLORS.chamberLight, 16, 18);
    chamberLight.position.set(0, 4.6, 0);
    scene.add(chamberLight);

    const floor = new THREE.GridHelper(16, 32, SCENE_COLORS.gridMajor, SCENE_COLORS.gridMinor);
    scene.add(floor);
    const walls = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(13, 5, 8)),
      new THREE.LineBasicMaterial({ color: SCENE_COLORS.walls, transparent: true, opacity: 0.45 }),
    );
    walls.position.y = 2.5;
    scene.add(walls);

    const cube = new THREE.BoxGeometry(0.9, 0.8, 0.9);
    const shelf = new THREE.BoxGeometry(BAYS * 1.1, 0.06, 1.1);
    const shelfMat = new THREE.MeshStandardMaterial({ color: SCENE_COLORS.shelf, metalness: 0.6, roughness: 0.45 });
    const meshes: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>[] = [];
    let index = 0;
    for (let row = 0; row < ROWS; row++) {
      for (let level = 0; level < LEVELS; level++) {
        const plank = new THREE.Mesh(shelf, shelfMat);
        plank.position.set(0, level * 1.05 + 0.03, 2.2 - row * 2.2);
        scene.add(plank);
        for (let bay = 0; bay < BAYS; bay++) {
          const mat = new THREE.MeshStandardMaterial({ color: COLORS.trader, roughness: 0.55, metalness: 0.1 });
          const mesh = new THREE.Mesh(cube, mat);
          mesh.position.set(-((BAYS - 1) * 1.1) / 2 + bay * 1.1, level * 1.05 + 0.48, 2.2 - row * 2.2);
          mesh.userData.index = index++;
          scene.add(mesh);
          meshes.push(mesh);
        }
      }
    }

    let kinds: SlotKind[] = slotKinds(0.33);
    const applyKinds = (next: SlotKind[]) => {
      kinds = next;
      meshes.forEach((mesh, i) => {
        const kind = kinds[i];
        mesh.material.color.set(COLORS[kind]);
        mesh.material.emissive.set(kind === "farmerOpen" ? SCENE_COLORS.openGlow : SCENE_COLORS.none);
        mesh.material.emissiveIntensity = kind === "farmerOpen" ? 0.55 : 0;
      });
    };
    applyKinds(kinds);

    let alarmOn = false;
    let pulseUntil = 0;
    const resize = () => {
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      renderer.setSize(width, height, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    const start = performance.now();
    let raf = 0;
    // The loop runs only while the canvas is on screen in a visible tab; `sync` starts it again when either comes back.
    let inView = true;
    const running = () => inView && !document.hidden;
    const tick = () => {
      raf = 0;
      if (!running()) return;
      const t = (performance.now() - start) / 1000;
      controls.update();
      chamberLight.color.set(alarmOn ? SCENE_COLORS.alarmLight : SCENE_COLORS.chamberLight);
      chamberLight.intensity = alarmOn ? 14 + 10 * Math.abs(Math.sin(t * 4)) : 16;
      const pulsing = performance.now() < pulseUntil;
      meshes.forEach((mesh, i) => {
        if (kinds[i] !== "farmerOpen") return;
        const wave = pulsing ? 0.5 + 0.5 * Math.sin(t * 9 + i * 0.4) : 0.5 + 0.15 * Math.sin(t * 2 + i * 0.3);
        mesh.material.emissiveIntensity = 0.3 + wave * (pulsing ? 1.4 : 0.5);
        mesh.scale.setScalar(pulsing ? 1 + 0.08 * wave : 1);
      });
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    const sync = () => {
      if (running() && !raf) raf = requestAnimationFrame(tick);
    };
    const inViewObserver = new IntersectionObserver((entries) => {
      inView = entries[entries.length - 1]?.isIntersecting ?? true;
      sync();
    });
    inViewObserver.observe(mount);
    document.addEventListener("visibilitychange", sync);
    tick();

    sceneApi.current = {
      setAlarm: (on) => { alarmOn = on; },
      pulse: () => { pulseUntil = performance.now() + 2_500; },
      setKinds: applyKinds,
    };

    return () => {
      cancelAnimationFrame(raf);
      reduceMotion.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", sync);
      inViewObserver.disconnect();
      observer.disconnect();
      controls.dispose();
      meshes.forEach((m) => m.material.dispose());
      cube.dispose();
      shelf.dispose();
      shelfMat.dispose();
      walls.geometry.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
      sceneApi.current = null;
    };
  }, []);

  useEffect(() => sceneApi.current?.setKinds(slotKinds(openShare)), [openShare]);
  useEffect(() => sceneApi.current?.setAlarm(alarm), [alarm]);
  useEffect(() => {
    if (pulse > 0) sceneApi.current?.pulse();
  }, [pulse]);

  const share = (part: number) => `${num(part * 100, lang, 1)}%`;
  const legend = [
    ["bg-slate-500", c.trader(share(SHARES.trader))], ["bg-sky-600", c.owner(share(SHARES.owner))],
    ["bg-amber-400", c.farmer(share(SHARES.farmer)) + (facility ? c.open(num(facility.open_smallholder_quota_mt, lang)) : "")],
  ];
  return (
    <div className="grid gap-3">
      <div className="well relative h-80 overflow-hidden lg:h-[26rem]">
        <div ref={mountRef} role="img" aria-label={c.scene} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
        <div className={cn("pointer-events-none absolute inset-0 transition-colors", alarm && "bg-rose-600/10")} />
      </div>
      <p className="t-small m-0 text-k-muted">{c.drag}</p>
      <ul className="t-small m-0 grid list-none gap-1.5 p-0 tabular-nums">
        {legend.map(([color, text]) => <li key={color} className="flex items-center gap-2.5"><span className={cn("size-3 shrink-0 rounded-sm", color)} aria-hidden />{text}</li>)}
      </ul>
    </div>
  );
}
