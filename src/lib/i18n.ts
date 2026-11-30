
const node = typeof document === "undefined" ? null : document.getElementById("i18n");
const table: Record<string, string> = node ? JSON.parse(node.textContent || "{}") : {};

export function tr(text: string, ...values: (string | number)[]): string {
  return (table[text] ?? text).replace(/\{(\d+)\}/g, (_, n) => String(values[+n]));
}
