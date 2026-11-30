import * as THREE from "three";
import { tr } from "../lib/i18n";
import { C, cssColor, el, isVisible, prefersReducedMotion } from "../lib/core";
import { loadLandscape } from "../lib/data";
import { INHERITED, MCOL0, WAYS, mechanismScene } from "./compare-scene";
import { journey, makeWorld, type Pt, type SearchEvent, type Way } from "./world";

interface Built {
  ev: SearchEvent[];
  objs: THREE.Object3D[];
  g: THREE.Group;
  heads: THREE.Sprite[];
}

export async function mount(): Promise<void> {
  const data = await loadLandscape();
  const WD = makeWorld(data);
  const { wrap, cv, rd, sc, cam, sp, gl, dim, cols, plc, at, panels, MLAB, discT, DL } = mechanismScene(WD);
  const R4: Partial<Record<Way, Built>> = {};
  let trial = data.typical;
  let B = data.trials[trial].budget;
  let looping = true;
  let drg: { x: number; y: number; t: number; p: number } | null = null;
  let touched = false;
  const reduced = prefersReducedMotion();
  const mT = el<HTMLInputElement>("mT");
  const mplay = el("mplay");
  const chips = el("mcomp");

  function arc(a: Pt, b: Pt, hgt: number, n: number): THREE.Vector3[] {
    const pa = at(a, 0.4);
    const pb = at(b, 0.4);
    const out: THREE.Vector3[] = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const p = pa.clone().lerp(pb, t);
      p.y += Math.sin(Math.PI * t) * hgt;
      out.push(p);
    }
    return out;
  }
  function trail(a: Pt, b: Pt): THREE.Vector3[] {
    const out: THREE.Vector3[] = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      out.push(at([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], 0.45));
    }
    return out;
  }
  function dispose(g: THREE.Object3D) {
    g.traverse((o: THREE.Object3D) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) (m.material as THREE.Material).dispose();
    });
  }

  function buildWay(way: Way) {
    const old = R4[way];
    if (old) {
      sc.remove(old.g);
      dispose(old.g);
    }
    const ev = journey(data, trial, way);
    const g = new THREE.Group();
    g.visible = false;
    sc.add(g);
    const objs: THREE.Object3D[] = [];
    const alone = way === "alone";
    const single = cssColor(C.ink2);
    for (const e of ev) {
      const c = new THREE.Color(alone ? single : MCOL0[e.i % MCOL0.length]);
      let obj: THREE.Object3D;
      if (e.inherited) {
        obj = new THREE.Line(new THREE.BufferGeometry().setFromPoints(arc(e.from, e.p, 7, 30)), new THREE.LineBasicMaterial({ color: INHERITED }));
      } else if (e.acc && !alone) {
        obj = new THREE.Line(new THREE.BufferGeometry().setFromPoints(trail(e.from, e.p)), new THREE.LineBasicMaterial({ color: c }));
      } else {
        obj = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: discT, color: c, transparent: true, opacity: alone && e.acc ? 1 : 0.45, depthWrite: false }),
        );
        obj.position.copy(at(e.p, 0.4));
        const s = alone && e.acc ? 2 : 0.9;
        obj.scale.set(s, s, 1);
      }
      obj.visible = false;
      g.add(obj);
      objs.push(obj);
    }
    const heads = (alone ? [single] : MCOL0).map((color) => {
      const hd = new THREE.Sprite(new THREE.SpriteMaterial({ map: discT, color: new THREE.Color(color), transparent: true, depthWrite: false }));
      hd.scale.set(2.6, 2.6, 1);
      g.add(hd);
      return hd;
    });
    R4[way] = { ev, objs, g, heads };
  }

  function buildAll() {
    B = data.trials[trial].budget;
    mT.max = String(B);
    for (const [way] of WAYS) buildWay(way);
    [...chips.children].forEach((b, k) => b.classList.toggle("on", k === trial));
  }

  function show(t: number) {
    WAYS.forEach(([way], wi) => {
      const o = R4[way];
      if (!o) return;
      let best = 0;
      let top: SearchEvent | null = null;
      let handed: SearchEvent | null = null;
      const headAt: Record<number, Pt> = {};
      o.ev.forEach((e, k) => {
        o.objs[k].visible = e.t <= t;
        if (e.t > t) return;
        if (e.v > best) {
          best = e.v;
          top = e;
        }
        if (e.inherited) handed = e;
        if (e.acc && way !== "alone") headAt[e.i] = e.p;
      });
      o.heads.forEach((h, i) => h.position.copy(at(way === "alone" ? WD.seed : headAt[i] || WD.seed, 1.1)));
      if (way === "alone") {
        const bestAnswer = top as SearchEvent | null;
        DL.best.on = !!bestAnswer;
        if (bestAnswer) DL.best.p.copy(at(bestAnswer.p, 3));
      } else {
        DL.heads[wi].forEach((L, i) => {
          L.on = !!headAt[i] && t < B * 0.7;
          if (headAt[i]) L.p.copy(at(headAt[i], 3.2));
        });
        const L = DL.inherited[wi];
        const port = handed as SearchEvent | null;
        if (L) {
          L.on = !!port && t <= 6;
          if (port) L.p.copy(at([(port.from[0] + port.p[0]) / 2, (port.from[1] + port.p[1]) / 2], 8.5));
        }
      }
      const mb = panels[wi].querySelector(".mb");
      if (mb) mb.innerHTML = t > 0 ? `${tr("best")} <b>${best.toFixed(4)}</b>` : "";
    });
    el("mTv").textContent = tr("trial {0} of {1} · evaluation {2} of {3}", trial + 1, data.trials.length, t, B);
  }

  chips.innerHTML = data.trials.map((_, k) => `<button type="button">${k + 1}</button>`).join("");
  chips.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>("button");
    if (!b) return;
    trial = [...chips.children].indexOf(b);
    buildAll();
    play();
  });
  mT.addEventListener("input", () => {
    looping = false;
    stop();
    show(+mT.value);
  });
  let raf = 0;
  function stop() {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    mplay.textContent = looping ? tr("Pause") : tr("Play");
    mplay.dataset.state = looping ? "pause" : "play";
  }
  function play() {
    if (raf) cancelAnimationFrame(raf);
    looping = true;
    mplay.textContent = tr("Pause");
    mplay.dataset.state = "pause";
    const t0 = performance.now();
    const st = (now: number) => {
      const t = Math.min(B, Math.round(((now - t0) / 9000) * B));
      mT.value = String(t);
      show(t);
      if (t < B) {
        raf = requestAnimationFrame(st);
        return;
      }
      raf = 0;
      looping = false;
      mplay.textContent = tr("Replay");
      mplay.dataset.state = "play";
    };
    st(t0);
  }
  mplay.addEventListener("click", () => {
    if (looping) {
      looping = false;
      stop();
    } else play();
  });
  buildAll();
  mT.value = String(B);
  show(B);
  if (reduced) {
    looping = false;
  } else {
    const io = new IntersectionObserver(
      (es) => {
        for (const en of es) {
          if (en.isIntersecting && !wrap.dataset.played) {
            wrap.dataset.played = "1";
            play();
          }
        }
      },
      { threshold: 0.3 },
    );
    io.observe(wrap);
  }

  cv.addEventListener("pointerdown", (e) => {
    drg = { x: e.clientX, y: e.clientY, t: gl.t, p: gl.p };
    touched = true;
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener("pointerup", () => {
    drg = null;
  });
  cv.addEventListener("pointermove", (e) => {
    if (!drg) return;
    gl.t = drg.t - (e.clientX - drg.x) * 0.006;
    gl.p = Math.max(0.12, Math.min(1.45, drg.p - (e.clientY - drg.y) * 0.005));
  });
  cv.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      gl.r = Math.max(70, Math.min(240, gl.r * (1 + e.deltaY * 0.001)));
    },
    { passive: false },
  );

  const v3 = new THREE.Vector3();
  const offscreen = "translate(-9999px,-9999px)";
  const fr = () => {
    requestAnimationFrame(fr);
    if (!isVisible(wrap)) return;
    if (!touched && !reduced) gl.t += 0.0005;
    sp.t += (gl.t - sp.t) * 0.12;
    sp.p += (gl.p - sp.p) * 0.12;
    sp.r += (gl.r - sp.r) * 0.12;
    plc();
    const c = cols();
    WAYS.forEach(([way], i) => {
      for (const [n] of WAYS) {
        const b = R4[n];
        if (b) b.g.visible = n === way;
      }
      const x = (i % c) * dim.PW;
      const y = dim.MH - (Math.floor(i / c) + 1) * dim.PH;
      rd.setViewport(x, y, dim.PW, dim.PH);
      rd.setScissor(x, y, dim.PW, dim.PH);
      rd.render(sc, cam);
    });
    const placed: [number, number, number, number][][] = [[], [], [], []];
    for (const L of MLAB) {
      if (!L.on) {
        L.el.style.transform = offscreen;
        continue;
      }
      v3.copy(L.p).project(cam);
      if (v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05) {
        L.el.style.transform = offscreen;
        continue;
      }
      const ox = (L.pi % c) * dim.PW;
      const oy = Math.floor(L.pi / c) * dim.PH;
      const w = L.w || (L.w = L.el.offsetWidth || 80);
      const h = 16;
      const hw = w / 2 + 8;
      const px = Math.max(ox + hw, Math.min(ox + dim.PW - hw, ox + ((v3.x + 1) / 2) * dim.PW));
      const py0 = Math.max(oy + 58, oy + ((1 - v3.y) / 2) * dim.PH);
      const box = (py: number): [number, number, number, number] => [px - w / 2 - 3, py - h, px + w / 2 + 3, py + 1];
      const hit = (r: [number, number, number, number]) =>
        placed[L.pi].some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
      let py = -1;
      for (const d of [0, -h - 2, h + 2, -2 * (h + 2), 2 * (h + 2), -3 * (h + 2)]) {
        const y = py0 + d;
        if (y < oy + 58 || y > oy + dim.PH - 4) continue;
        if (!hit(box(y))) {
          py = y;
          break;
        }
      }
      if (py < 0) {
        L.el.style.transform = offscreen;
        continue;
      }
      placed[L.pi].push(box(py));
      L.el.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`;
    }
  };
  fr();
}
