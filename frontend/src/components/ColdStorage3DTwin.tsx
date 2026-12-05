import { CloudRain, Droplets, Gauge, PlugZap, RotateCcw, Thermometer, Warehouse, Wind, Zap } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import { api, ApiError } from "../api/client";
import { cn, pct } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { SCENE_COLORS } from "../lib/sceneColors";
import { getState, pushAlert, refreshQuota, refreshTelemetry, setState, useAppState } from "../state/store";
import { Badge, Button, Panel, Spinner } from "./ui";

const BAYS = 10;
const LEVELS = 4;
const ROWS = 3;
const TOTAL = BAYS * LEVELS * ROWS;
const SHARES = { trader: 0.45, owner: 0.3232, farmer: 0.2268 };
const NATIONAL_ROT_BASELINE = 9.0;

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
    title: "Cold-storage chamber inspector",
    alarm: "Alarm",
    nominal: "Nominal",
    canvasLabel: "Rotatable 3D cold storage racks",
    chips: { chamber: "Chamber", power: "Power", rot: "Rot risk", set: "set", vs: "vs", diesel: "Diesel backup", outage: "Outage", grid: "Grid" },
    legend: { traders: "Traders 45%", owners: "Owners 32.3%", farmers: "Farmers 22.7%", open: "t open" },
    buttons: { power: "Simulate power outage", flood: "Simulate haor flood", reset: "Reset" },
    floodLine: "Haor: {red} red · {trucks} harvest dispatches",
    alerts: {
      powerTitle: "Chamber power cut injected",
      powerBody: "{msg} coldchain-iot-mcp now routes smallholder slots to {dest}.",
      nextFacility: "the next open facility",
      powerFail: "Power-cut simulation failed",
      floodTitle: "Sentinel-1 SAR flash-flood alert",
      floodBody: "{msg} {red} haor upazilas RED; {trucks} early-harvest truck dispatches; {farmers} farmers queued for Bangla voice calls.",
      floodFail: "Flood simulation failed",
      resetTitle: "Anomalies cleared",
      resetBody: "Chamber and haor back to live conditions.",
      resetFail: "Reset failed",
      unreachable: "Backend unreachable",
    },
  },
  bn: {
    title: "কোল্ড স্টোরেজ চেম্বার ইন্সপেক্টর",
    alarm: "অ্যালার্ম",
    nominal: "স্বাভাবিক",
    canvasLabel: "ঘোরানো যায় এমন 3D কোল্ড স্টোরেজ র‍্যাক",
    chips: { chamber: "চেম্বার", power: "পাওয়ার", rot: "পচনের ঝুঁকি", set: "সেট", vs: "বনাম", diesel: "ডিজেল ব্যাকআপ", outage: "বিদ্যুৎ নেই", grid: "গ্রিড" },
    legend: { traders: "ট্রেডার 45%", owners: "মালিক 32.3%", farmers: "কৃষক 22.7%", open: "t খালি" },
    buttons: { power: "বিদ্যুৎ বিভ্রাট সিমুলেট করুন", flood: "হাওর বন্যা সিমুলেট করুন", reset: "রিসেট" },
    floodLine: "হাওর: {red} লাল · {trucks} হারভেস্ট ডিসপ্যাচ",
    alerts: {
      powerTitle: "চেম্বারে পাওয়ার কাট ইনজেক্ট হয়েছে",
      powerBody: "{msg} coldchain-iot-mcp এখন প্রান্তিক কৃষকের স্লট {dest}-এ পাঠাচ্ছে।",
      nextFacility: "পরবর্তী খালি ফ্যাসিলিটি",
      powerFail: "পাওয়ার-কাট সিমুলেশন ব্যর্থ",
      floodTitle: "Sentinel-1 SAR আকস্মিক বন্যা সতর্কতা",
      floodBody: "{msg} {red}টি হাওর উপজেলা RED; {trucks}টি আর্লি-হারভেস্ট ট্রাক ডিসপ্যাচ; {farmers} জন কৃষক বাংলা ভয়েস কলের অপেক্ষায়।",
      floodFail: "বন্যা সিমুলেশন ব্যর্থ",
      resetTitle: "অ্যানোমালি মুছে ফেলা হয়েছে",
      resetBody: "চেম্বার ও হাওর আবার লাইভ অবস্থায়।",
      resetFail: "রিসেট ব্যর্থ",
      unreachable: "ব্যাকএন্ডে সংযোগ নেই",
    },
  },
};

/** Fill {slot}s so only the words live in COPY. */
const fmt = (t: string, vals: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k: string) => String(vals[k] ?? ""));

export function ColdStorage3DTwin({ className }: { className?: string }) {
  const c = useCopy(COPY);
  const mountRef = useRef<HTMLDivElement>(null);
  const telemetry = useAppState((s) => s.telemetry);
  const quota = useAppState((s) => s.quota);
  const alarm = useAppState((s) => s.chamberAlarm);
  const pulse = useAppState((s) => s.reservationPulse);
  const focus = useAppState((s) => s.focusChamber);
  const flood = useAppState((s) => s.floodReport);
  const [busy, setBusy] = useState<"power" | "flood" | "reset" | null>(null);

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

  const simulatePowerCut = async () => {
    setBusy("power");
    try {
      const before = getState().quota?.facilities.find((f) => f.power_status !== "OUTAGE" && f.facility_id !== focus.facilityId);
      const response = await api.simulatePowerCut(focus.facilityId);
      await Promise.all([refreshTelemetry(), refreshQuota()]);
      pushAlert("danger", c.alerts.powerTitle, fmt(c.alerts.powerBody, { msg: response.message, dest: before?.name ?? c.alerts.nextFacility }));
    } catch (error) {
      pushAlert("danger", c.alerts.powerFail, error instanceof ApiError ? error.message : c.alerts.unreachable);
    } finally {
      setBusy(null);
    }
  };

  const simulateFlood = async () => {
    setBusy("flood");
    try {
      const injected = await api.simulateFlashFlood("Tahirpur");
      const report = await api.sarFloodCheck();
      setState({ floodReport: report });
      const red = report.voice_alerts.filter((a) => a.alert_level === "RED");
      pushAlert("warn", c.alerts.floodTitle, fmt(c.alerts.floodBody, { msg: injected.message, red: red.length, trucks: report.early_harvest_dispatches.length, farmers: report.voice_alerts.reduce((s, a) => s + a.recipients, 0).toLocaleString() }));
      void api.voiceInteract({ preset_id: "sunamganj_haor_flood", offline_mode: getState().offlineMode }).then((r) => setState({ lastVoice: r.data })).catch(() => undefined);   // the alert above already told the story
    } catch (error) {
      pushAlert("danger", c.alerts.floodFail, error instanceof ApiError ? error.message : c.alerts.unreachable);
    } finally {
      setBusy(null);
    }
  };

  const reset = async () => {
    setBusy("reset");
    try {
      await api.clearAnomalies();
      setState({ floodReport: null });
      await Promise.all([refreshTelemetry(), refreshQuota()]);
      pushAlert("success", c.alerts.resetTitle, c.alerts.resetBody);
    } catch (error) {
      pushAlert("danger", c.alerts.resetFail, error instanceof ApiError ? error.message : c.alerts.unreachable);
    } finally {
      setBusy(null);
    }
  };

  const power = telemetry?.power_source;
  return (
    <Panel
      className={className}
      icon={<Warehouse className="size-4" aria-hidden />}
      title={`${c.title} · ${telemetry?.facility_name ?? focus.facilityId} / ${focus.chamberId}`}
      actions={<Badge tone={alarm ? "red" : "emerald"}>{alarm ? c.alarm : c.nominal}</Badge>}
      bodyClassName="flex flex-col p-0"
    >
      <div className="well relative m-3 mb-0 h-[320px] min-h-[260px] flex-1 overflow-hidden">
        <div ref={mountRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" aria-label={c.canvasLabel} />
        <div className={cn("pointer-events-none absolute inset-0 transition-colors", alarm && "bg-rose-600/10")} />
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex max-w-[calc(100%-1.25rem)] flex-wrap gap-1.5">
          <TelemetryChip icon={<Thermometer className="size-3" aria-hidden />} label={c.chips.chamber} alert={(telemetry?.temperature_c ?? 9.5) > 10}
            value={telemetry ? `${telemetry.temperature_c.toFixed(1)} °C · ${c.chips.set} 9.5 °C` : "…"} />
          <TelemetryChip icon={<Droplets className="size-3" aria-hidden />} label="RH" alert={(telemetry?.relative_humidity_pct ?? 93) > 95}
            value={telemetry ? pct(telemetry.relative_humidity_pct) : "…"} />
          <TelemetryChip icon={<Wind className="size-3" aria-hidden />} label="CO₂" alert={(telemetry?.co2_ppm ?? 0) > 3000}
            value={telemetry ? `${telemetry.co2_ppm.toFixed(0)} ppm` : "…"} />
          <TelemetryChip icon={<PlugZap className="size-3" aria-hidden />} label={c.chips.power} alert={power === "OUTAGE"}
            value={power === "DIESEL_GENERATOR" ? c.chips.diesel : power === "OUTAGE" ? c.chips.outage : power === "GRID" ? c.chips.grid : "…"} />
          <TelemetryChip icon={<Gauge className="size-3" aria-hidden />} label={c.chips.rot} alert={(telemetry?.rot_risk_pct ?? 0) > 5}
            value={telemetry ? `${pct(telemetry.rot_risk_pct)} ${c.chips.vs} ${NATIONAL_ROT_BASELINE}%` : "…"} />
        </div>
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 flex flex-wrap gap-1.5">
          <Legend color="bg-slate-500" label={c.legend.traders} />
          <Legend color="bg-sky-600" label={c.legend.owners} />
          <Legend color="bg-amber-400" label={`${c.legend.farmers}${facility ? ` · ${facility.open_smallholder_quota_mt.toFixed(0)} ${c.legend.open}` : ""}`} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-3 py-3">
        <Button variant="danger" onClick={() => void simulatePowerCut()} disabled={busy !== null}>
          {busy === "power" ? <Spinner /> : <Zap className="size-4" aria-hidden />} {c.buttons.power}
        </Button>
        <Button variant="accent" onClick={() => void simulateFlood()} disabled={busy !== null}>
          {busy === "flood" ? <Spinner /> : <CloudRain className="size-4" aria-hidden />} {c.buttons.flood}
        </Button>
        <Button onClick={() => void reset()} disabled={busy !== null}>
          {busy === "reset" ? <Spinner /> : <RotateCcw className="size-4" aria-hidden />} {c.buttons.reset}
        </Button>
        {flood && (
          <span className="text-xs text-amber-800">
            {fmt(c.floodLine, { red: flood.rows.filter((r) => r.alert_level === "RED").length, trucks: flood.early_harvest_dispatches.length })}
          </span>
        )}
      </div>
    </Panel>
  );
}

function TelemetryChip({ icon, label, value, alert }: { icon: ReactNode; label: string; value: string; alert: boolean }) {
  return (
    <div className={cn("rounded-md px-2 py-1 ring-1 ring-inset backdrop-blur-sm",
      alert ? "bg-rose-950/70 text-rose-200 ring-rose-400/50" : "bg-slate-900/70 text-slate-100 ring-white/10")}>
      <div className="flex items-center gap-1 text-xs text-slate-300">{icon}{label}</div>
      <div className="font-mono text-xs font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1 rounded-md bg-slate-900/70 px-1.5 py-0.5 text-xs text-slate-200 ring-1 ring-inset ring-white/10 backdrop-blur-sm">
      <span className={cn("size-2.5 rounded-sm", color)} /> {label}
    </span>
  );
}
