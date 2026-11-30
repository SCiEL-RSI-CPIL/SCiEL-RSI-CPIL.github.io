import { C, el, esc } from "../lib/core";
import { tr } from "../lib/i18n";
import { loadLineage } from "../lib/data";

const SCALE = 50;

const NAMES: Record<string, () => string> = {
  "First autocorrelation": () => tr("First autocorrelation"),
  "Second autocorrelation": () => tr("Second autocorrelation"),
  "Minimum overlap": () => tr("Minimum overlap"),
  "Third autocorrelation": () => tr("Third autocorrelation"),
  "Signed third autocorrelation": () => tr("Signed third autocorrelation"),
};

export async function mount(): Promise<void> {
  const d = await loadLineage();
  const bar = (steps: number, color: string) =>
    `<div><i style="width:${((steps / SCALE) * 100).toFixed(1)}%;background:${color}"></i><em>${steps}</em></div>`;
  const rows = d.start.map(
    ([name, cold, heir]) =>
      `<div class="hb-row"><span class="l">${esc(NAMES[name]?.() ?? name)}</span>` +
      `<div class="hb-pair">${bar(cold, C.ruleStrong)}${bar(heir, C.accent)}</div>` +
      `<span class="v">${(cold / heir).toFixed(1)}×</span></div>`,
  );
  el("headstart").innerHTML =
    `<div class="hb"><p class="hb-key"><span><i style="background:${C.ruleStrong}"></i>${tr("steps of a cold run")}</span>` +
    `<span><i style="background:${C.accent}"></i>${tr("steps of a run that inherits")}</span></p>${rows.join("")}</div>`;
}
