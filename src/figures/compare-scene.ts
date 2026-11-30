
import * as THREE from "three";
import { tr } from "../lib/i18n";
import { C, cssColor, el } from "../lib/core";
import { demeName } from "../data/names";
import { createRenderer, discTexture, glowTexture, type Pt, type Way, type World } from "./world";

export interface MLabel {
  pi: number;
  el: HTMLDivElement;
  p: THREE.Vector3;
  on: boolean;
  w?: number;
}

export interface Spherical {
  t: number;
  p: number;
  r: number;
}

export const MCOL0 = ["#3A6EA5", "#D0702F", "#3F8F5C"];
export const INHERITED = 0xa63d3d;
export const WAYS: [Way, string][] = [
  ["alone", tr("The model alone · best of N")],
  ["cold", tr("A cold run")],
  ["pool", tr("An heir of independent runs")],
  ["chain", tr("An heir of a chain")],
];

export function mechanismScene(WD: World) {
  const wrap = el("mech3d");
  const cv = el<HTMLCanvasElement>("cmech");
  const ovm = el("ovmech");
  const cols = () => ((wrap.clientWidth || 1400) < 900 ? 2 : 4);
  const dim = { MW: 0, PW: 0, PH: 0, MH: 0 };
  function size() {
    dim.MW = wrap.clientWidth || 1400;
    const c = cols();
    dim.PW = dim.MW / c;
    dim.PH = Math.round(dim.PW * 0.92);
    dim.MH = dim.PH * (4 / c);
  }
  size();
  const bg = cssColor(C.bg);
  const rd = createRenderer(cv);
  rd.setSize(dim.MW, dim.MH, false);
  rd.setScissorTest(true);
  const sc = new THREE.Scene();
  sc.fog = new THREE.Fog(bg, 140, 300);
  const cam = new THREE.PerspectiveCamera(34, dim.PW / dim.PH, 0.1, 600);
  const XL = 84;
  const YL = 18;
  const tg = new THREE.Vector3(0, 4, 0);
  const sp: Spherical = { t: -0.45, p: 0.9, r: (wrap.clientWidth || 1400) < 600 ? 180 : 158 };
  const gl: Spherical = { t: sp.t, p: sp.p, r: sp.r };
  function plc() {
    cam.position.set(
      tg.x + sp.r * Math.sin(sp.p) * Math.sin(sp.t),
      tg.y + sp.r * Math.cos(sp.p),
      tg.z + sp.r * Math.sin(sp.p) * Math.cos(sp.t),
    );
    cam.lookAt(tg);
  }
  const X = (x: number) => (x * XL) / 2;
  const Z = (y: number) => (-y * XL) / 2;
  const Hh = (v: number) => v * YL;
  const at = (p: Pt, lift?: number) => new THREE.Vector3(X(p[0]), Hh(WD.f(p[0], p[1])) + (lift || 0.35), Z(p[1]));

  ovm.innerHTML = "";
  const panels = WAYS.map((m) => {
    const d = document.createElement("div");
    d.className = "mpanel";
    d.innerHTML = `<div class="mt">${m[1]}</div><div class="mb"></div>`;
    ovm.appendChild(d);
    return d;
  });
  function layout() {
    const c = cols();
    panels.forEach((d, i) => {
      d.style.left = `${(i % c) * dim.PW}px`;
      d.style.top = `${Math.floor(i / c) * dim.PH}px`;
      d.style.width = `${dim.PW}px`;
      d.style.height = `${dim.PH}px`;
    });
  }
  layout();
  addEventListener("resize", () => {
    size();
    rd.setSize(dim.MW, dim.MH, false);
    cam.aspect = dim.PW / dim.PH;
    cam.updateProjectionMatrix();
    layout();
  });

  const MLAB: MLabel[] = [];
  function mlab(pi: number, text: string, cls: string, color: string): MLabel {
    const e = document.createElement("div");
    e.className = `l3 ${cls}`;
    e.textContent = text;
    e.style.color = color;
    ovm.appendChild(e);
    const L: MLabel = { pi, el: e, p: new THREE.Vector3(), on: true };
    MLAB.push(L);
    return L;
  }

  const N = 130;
  const pos: number[] = [];
  const col: number[] = [];
  const ix: number[] = [];
  const vals: number[] = [];
  const LOW = new THREE.Color("#F1F3F7");
  const HIGH = new THREE.Color("#1f5fc9");
  const OFF = new THREE.Color("#E4E4E2");
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const x = -1 + (2 * i) / N;
      const y = -1 + (2 * j) / N;
      const ok = WD.explored(x, y);
      const v = WD.f(x, y);
      vals.push(ok ? v : -1);
      const c = ok ? LOW.clone().lerp(HIGH, Math.pow(Math.floor(v * 14) / 14, 1.15)) : OFF;
      pos.push(X(x), ok ? Hh(v) : 0, Z(y));
      col.push(c.r, c.g, c.b);
    }
  const okv = (k: number) => vals[k] >= 0;
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i;
      if (okv(a) && okv(a + 1) && okv(a + N + 1)) ix.push(a, a + 1, a + N + 1);
      if (okv(a + 1) && okv(a + N + 2) && okv(a + N + 1)) ix.push(a + 1, a + N + 2, a + N + 1);
    }
  const tg2 = new THREE.BufferGeometry();
  tg2.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  tg2.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  tg2.setIndex(ix);
  sc.add(new THREE.Mesh(tg2, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));

  function march(levelFn: (k: number) => number, lv: number, lift: number, color: number, op: number) {
    const out: number[] = [];
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const a0 = j * (N + 1) + i;
        const ids = [a0, a0 + 1, a0 + N + 2, a0 + N + 1];
        const cs: Pt[] = [
          [i, j],
          [i + 1, j],
          [i + 1, j + 1],
          [i, j + 1],
        ];
        const vs = ids.map(levelFn);
        const pts: Pt[] = [];
        for (let e = 0; e < 4; e++) {
          const v0 = vs[e];
          const v1 = vs[(e + 1) % 4];
          if (v0 < lv !== v1 < lv) {
            const f = (lv - v0) / (v1 - v0);
            const p0 = cs[e];
            const p1 = cs[(e + 1) % 4];
            pts.push([-1 + (2 * (p0[0] + (p1[0] - p0[0]) * f)) / N, -1 + (2 * (p0[1] + (p1[1] - p0[1]) * f)) / N]);
          }
        }
        for (let q = 0; q + 1 < pts.length; q += 2) {
          const A = pts[q];
          const Bq = pts[q + 1];
          out.push(X(A[0]), lift, Z(A[1]), X(Bq[0]), lift, Z(Bq[1]));
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
    sc.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: op })));
  }
  for (const lv of [0.2, 0.4, 0.6, 0.8]) march((k) => vals[k], lv, Hh(lv) + 0.08, 0x6f8fbf, 0.28);
  march((k) => (vals[k] >= 0 ? 1 : 0), 0.5, 0.25, 0x1a9bb5, 0.95);

  const glowT = glowTexture();
  const discT = discTexture();
  const sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: new THREE.Color(cssColor(C.ink)), transparent: true, opacity: 0.15, depthWrite: false }));
  sm.position.copy(at(WD.summit, 0.8));
  sm.scale.set(11, 11, 1);
  sc.add(sm);
  const sd = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: discT, color: new THREE.Color(cssColor(C.ink)), transparent: true, depthWrite: false }),
  );
  sd.position.copy(at(WD.seed, 0.6));
  sd.scale.set(2.2, 2.2, 1);
  sc.add(sd);

  for (const pi of [0, 1, 2, 3]) {
    mlab(pi, tr("seed program"), "mlab", C.ink2).p.copy(at(WD.seed, 3));
    mlab(pi, tr("best found"), "mlab", C.ink).p.copy(at(WD.summit, 5));
  }
  const heads = (pi: number) => MCOL0.map((color, i) => mlab(pi, demeName(i), "mlab sm", color));
  const DL = {
    best: mlab(0, tr("best answer"), "mlab", C.ink),
    heads: [[], heads(1), heads(2), heads(3)],
    inherited: [null, null, mlab(2, tr("inherited from independent runs"), "mlab", "#A63D3D"), mlab(3, tr("inherited from the chain"), "mlab", "#A63D3D")],
  };
  return { wrap, cv, ovm, rd, sc, cam, sp, gl, dim, cols, plc, at, panels, MLAB, discT, DL };
}
