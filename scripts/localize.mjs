// After `astro build`: translate dist/index.html into dist/<locale>/ from i18n/<locale>.json. Each element with
// direct text is one unit, inline children become numbered tags; untranslated units stay in English.
// `node scripts/localize.mjs --extract` writes the current units to i18n/source.json.
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { parseHTML } from "linkedom";

const OUT = "dist";
const LOCALES = { zh: "ltr", ru: "ltr", ar: "rtl" };
const SKIP = new Set(["SCRIPT", "STYLE", "PRE", "CODE", "SVG", "MATH", "TEMPLATE", "NOSCRIPT"]);
const ATTRS = ["title", "aria-label", "alt", "placeholder"];
const META = ['meta[name="description"]', 'meta[property="og:title"]', 'meta[property="og:description"]',
  'meta[property="og:image:alt"]', 'meta[name="twitter:title"]', 'meta[name="twitter:description"]'];
const LETTER = /\p{L}/u;

const closed = (el) => SKIP.has(el.tagName.toUpperCase()) || el.getAttribute("translate") === "no" || el.classList.contains("katex");
const opaque = (el) => closed(el) || el.tagName === "IMG" || el.tagName === "BR" || !LETTER.test(el.textContent);
const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && LETTER.test(n.textContent));

function units(root) {
  const found = [];
  const walk = (el) => {
    if (closed(el)) return;
    if (ownText(el)) found.push(el);
    else for (const child of el.children) walk(child);
  };
  walk(root);
  return found;
}

function serialize(el, slots) {
  let out = "";
  for (const node of el.childNodes) {
    if (node.nodeType === 3) out += node.textContent.replace(/\s+/g, " ");
    else if (node.nodeType === 1) {
      slots.push(node);
      const n = slots.length;
      out += opaque(node) ? `<${n}/>` : `<${n}>${serialize(node, slots)}</${n}>`;
    }
  }
  return out;
}

function rebuild(document, el, text, slots) {
  const stack = [document.createDocumentFragment()];
  for (const token of text.split(/(<\/?\d+\/?>)/)) {
    const tag = token.match(/^<(\/?)(\d+)(\/?)>$/);
    if (!tag) {
      if (token) stack.at(-1).appendChild(document.createTextNode(token));
    } else if (tag[3]) stack.at(-1).appendChild(slots[tag[2] - 1]);
    else if (tag[1]) stack.pop();
    else {
      const shell = slots[tag[2] - 1].cloneNode(false);
      stack.at(-1).appendChild(shell);
      stack.push(shell);
    }
  }
  el.replaceChildren(stack[0]);
}

function strings(document) {
  const list = [];
  for (const el of units(document.body)) list.push(serialize(el, []).trim());
  for (const el of document.querySelectorAll("*")) for (const a of ATTRS) if (LETTER.test(el.getAttribute(a) || "")) list.push(el.getAttribute(a));
  for (const el of document.querySelectorAll(META.join(","))) list.push(el.getAttribute("content"));
  list.push(document.title);
  return [...new Set(list)];
}

function scriptStrings(dir = "src") {
  const list = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) list.push(...scriptStrings(path));
    else if (/\.(ts|astro)$/.test(entry.name)) {
      for (const m of readFileSync(path, "utf8").matchAll(/\btr\(\s*("(?:[^"\\]|\\.)*")/g)) list.push(JSON.parse(m[1]));
    }
  }
  return [...new Set(list)];
}

const source = readFileSync(`${OUT}/index.html`, "utf8");
const drawn = scriptStrings();

if (process.argv.includes("--extract")) {
  mkdirSync("i18n", { recursive: true });
  const list = [...new Set([...strings(parseHTML(source).document), ...drawn])];
  writeFileSync("i18n/source.json", JSON.stringify(list, null, 1) + "\n");
  console.log(`${list.length} units → i18n/source.json`);
  process.exit(0);
}

for (const [locale, dir] of Object.entries(LOCALES)) {
  const file = `i18n/${locale}.json`;
  const table = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const { document } = parseHTML(source);
  let missing = 0;
  for (const el of units(document.body)) {
    const slots = [];
    const target = table[serialize(el, slots).trim()];
    if (target) rebuild(document, el, target, slots);
    else missing += 1;
  }
  for (const el of document.querySelectorAll("*")) for (const a of ATTRS) if (table[el.getAttribute(a)]) el.setAttribute(a, table[el.getAttribute(a)]);
  for (const el of document.querySelectorAll(META.join(","))) if (table[el.getAttribute("content")]) el.setAttribute("content", table[el.getAttribute("content")]);
  if (table[document.title]) document.title = table[document.title];
  for (const a of document.querySelectorAll("a[href]")) if (table[a.getAttribute("href")]) a.setAttribute("href", table[a.getAttribute("href")]);
  const shipped = document.createElement("script");
  shipped.setAttribute("type", "application/json");
  shipped.setAttribute("id", "i18n");
  shipped.textContent = JSON.stringify(Object.fromEntries(drawn.filter((k) => table[k]).map((k) => [k, table[k]]))).replace(/</g, "\\u003c");
  document.head.appendChild(shipped);
  missing += drawn.filter((k) => !table[k]).length;
  const root = document.documentElement;
  root.setAttribute("lang", locale);
  root.setAttribute("dir", dir);
  const home = document.querySelector('link[rel="canonical"]').getAttribute("href");
  for (const el of document.querySelectorAll('link[rel="canonical"], meta[property="og:url"]')) el.setAttribute(el.tagName === "LINK" ? "href" : "content", `${home}${locale}/`);
  for (const a of document.querySelectorAll(".lang a")) {
    if (a.getAttribute("hreflang") === locale) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  mkdirSync(`${OUT}/${locale}`, { recursive: true });
  writeFileSync(`${OUT}/${locale}/index.html`, document.toString());
  console.log(`${locale} → ${OUT}/${locale}/index.html, ${missing} units left in English`);
}
