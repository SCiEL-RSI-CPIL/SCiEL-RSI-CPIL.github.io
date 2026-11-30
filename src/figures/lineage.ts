import { C, el } from "../lib/core";
import { tr } from "../lib/i18n";
import { loadLineage } from "../lib/data";
import type { LineageTest } from "../lib/data";

const W = 560;
const H = 300;
const PAD = { l: 44, r: 14, t: 14, b: 30 };
const X = [-0.5, 1.1];
const Y = [-0.8, 1.6];

export async function mount(): Promise<void> {
  const d = await loadLineage();
  const closer = (t: LineageTest) => (10 ** t.digits).toFixed(1);
  const cards: [string, LineageTest, string][] = [
    [tr("An heir, against a cold run"), d.heir, tr("ends {0}× closer to the best known value", closer(d.heir))],
    [tr("What an heir hands on, against what a cold run hands on"), d.handed, tr("the next run starts {0}× closer", closer(d.handed))],
    [tr("A chain of runs, against the same runs made independently"), d.chain, tr("starts {0}× closer", closer(d.chain))],
  ];
  const x = (v: number) => PAD.l + ((v - X[0]) / (X[1] - X[0])) * (W - PAD.l - PAD.r);
  const y = (v: number) => H - PAD.b - ((v - Y[0]) / (Y[1] - Y[0])) * (H - PAD.t - PAD.b);
  const line = (v: number) => d.intercept + d.slope * v;
  const tick = (v: number) => (v === 0 ? "0" : v.toFixed(1));
  const xt = [-0.4, 0, 0.4, 0.8].map(
    (v) => `<text x="${x(v)}" y="${H - 10}" text-anchor="middle" font-size="11" fill="${C.muted}">${tick(v)}</text>`,
  );
  const yt = [-0.5, 0, 0.5, 1, 1.5].map(
    (v) => `<text x="${PAD.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="${C.muted}">${tick(v)}</text>`,
  );
  const dots = d.pairs.map(
    ([a, b]) => `<circle cx="${x(a).toFixed(1)}" cy="${y(b).toFixed(1)}" r="4" fill="${C.accent}" fill-opacity="0.7"/>`,
  );
  el("lineage").innerHTML =
    '<div class="stat-cards three">' +
    cards
      .map(
        ([name, t, sub]) =>
          `<div class="stat-card"><p class="sc-name">${name}</p>` +
          `<p class="sc-big"><span class="sc-to" style="color:${C.accent}">${t.ahead}</span>` +
          `<span class="sc-from">${tr("of {0}", t.n)}</span></p>` +
          `<p class="sc-sub">${sub}</p></div>`,
      )
      .join("") +
    "</div>" +
    `<div class="hb"><h4 style="margin-top:22px">${tr("The more a run gained, the more its successor gains")}</h4>` +
    `<p style="margin:0 0 4px">${tr("↑ gain of the next run on a new problem, digits")}</p></div>` +
    `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${tr("The more a run gained, the more its successor gains")}" style="direction:ltr">` +
    `<line x1="${x(X[0])}" x2="${x(X[1])}" y1="${y(0)}" y2="${y(0)}" stroke="${C.ruleStrong}"/>` +
    `<line x1="${x(0)}" x2="${x(0)}" y1="${y(Y[0])}" y2="${y(Y[1])}" stroke="${C.ruleStrong}"/>` +
    xt.join("") +
    yt.join("") +
    dots.join("") +
    `<line x1="${x(X[0])}" x2="${x(X[1])}" y1="${y(line(X[0]))}" y2="${y(line(X[1]))}" stroke="${C.chord}" stroke-width="2"/>` +
    "</svg>" +
    `<div class="hb"><p style="margin:0;text-align:end">${tr("gain of a run over a cold run, digits →")}</p>` +
    `<p class="hb-key" style="margin:10px 0 0"><span><i class="dot" style="background:${C.accent}"></i>${tr("one pair of runs")}</span>` +
    `<span><i style="background:${C.chord};height:2px"></i>${tr("trend: {0} of a gain is handed on", `${Math.round(d.slope * 100)}%`)}</span></p></div>`;
}
