
import * as THREE from "three";
import { C, cssColor } from "../lib/core";

THREE.ColorManagement.enabled = false;

export function createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
  const rd = new THREE.WebGLRenderer({ canvas, antialias: true });
  rd.outputColorSpace = THREE.LinearSRGBColorSpace;
  rd.setPixelRatio(Math.min(devicePixelRatio, 2));
  rd.setClearColor(new THREE.Color(cssColor(C.bg)), 1);
  return rd;
}

import type { Landscape } from "../lib/data";

export type Pt = [number, number];

export interface World {
  f(x: number, y: number): number;
  explored(x: number, y: number): boolean;
  seed: Pt;
  summit: Pt;
}

export function makeWorld(d: Landscape): World {
  const n = d.n;
  const cell = (v: number) => Math.max(0, Math.min(n, ((v + 1) / 2) * n));
  const at = (i: number, j: number) => Math.max(0, d.surface[j * (n + 1) + i]);
  function f(x: number, y: number): number {
    const u = cell(x);
    const v = cell(y);
    const i = Math.min(n - 1, Math.floor(u));
    const j = Math.min(n - 1, Math.floor(v));
    const a = u - i;
    const b = v - j;
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  }
  const explored = (x: number, y: number) => d.surface[Math.round(cell(y)) * (n + 1) + Math.round(cell(x))] >= 0;
  return { f, explored, seed: d.seed, summit: d.summit };
}

export type Way = "alone" | "cold" | "pool" | "chain";

export interface SearchEvent {
  t: number;
  inherited: boolean;
  i: number;
  p: Pt;
  from: Pt;
  v: number;
  acc: boolean;
}

export const journey = (d: Landscape, trial: number, way: Way): SearchEvent[] =>
  d.trials[trial].ways[way].map(([t, kind, i, x, y, fx, fy, v, acc]) => ({
    t,
    inherited: kind === "port",
    i,
    p: [x, y],
    from: [fx, fy],
    v,
    acc: acc === 1,
  }));

function canvasTexture(draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (g) draw(g);
  return new THREE.CanvasTexture(c);
}

export function glowTexture(): THREE.CanvasTexture {
  return canvasTexture((g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.3, "rgba(255,255,255,.35)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });
}

export function discTexture(): THREE.CanvasTexture {
  return canvasTexture((g) => {
    g.beginPath();
    g.arc(32, 32, 24, 0, 7);
    g.fillStyle = "#fff";
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = cssColor(C.bg);
    g.stroke();
  });
}
