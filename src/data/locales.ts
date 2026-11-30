
export interface Locale {
  code: string;
  label: string;
  path: string;
  dir: "ltr" | "rtl";
}

export const LOCALES: Locale[] = [
  { code: "en", label: "EN", path: "/", dir: "ltr" },
  { code: "zh", label: "中文", path: "/zh/", dir: "ltr" },
  { code: "ru", label: "RU", path: "/ru/", dir: "ltr" },
  { code: "ar", label: "عربي", path: "/ar/", dir: "rtl" },
];
