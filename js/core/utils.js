export const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"]; // nomor hari = indeks + 1

export const uid = () =>
  crypto.randomUUID?.() ??
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const pad = (n) => String(n).padStart(2, "0");
export const toISO = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDate = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const today = () => toISO(new Date());
export const addDays = (s, n) => {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
export const dayOf = (s) => parseDate(s).getDay();
export const isDate = (s) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && toISO(parseDate(s)) === s;
export const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const formatDate = (s) =>
  parseDate(s).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
export const formatMonth = (ym) =>
  parseDate(`${ym}-01`).toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });

// Template HTML yang otomatis meng-escape semua nilai (mencegah XSS).
class SafeHTML {
  constructor(s) {
    this.s = s;
  }
  toString() {
    return this.s;
  }
}
const ENTITIES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const render = (v) => {
  if (Array.isArray(v)) return v.map(render).join("");
  if (v instanceof SafeHTML) return v.s;
  if (v === null || v === undefined || v === false) return "";
  return String(v).replace(/[&<>"']/g, (c) => ENTITIES[c]);
};
export const html = (strings, ...values) =>
  new SafeHTML(
    strings.reduce(
      (out, s, i) => out + s + (i < values.length ? render(values[i]) : ""),
      "",
    ),
  );

export class ValidationError extends Error {}
export const assert = (condition, message) => {
  if (!condition) throw new ValidationError(message);
};

export function text(value, label, { required = true, max = 100 } = {}) {
  const v = String(value ?? "").trim();
  assert(!required || v, `${label} wajib diisi.`);
  assert(v.length <= max, `${label} maksimal ${max} karakter.`);
  return v;
}

export function integer(value, label, { min = 0, max = 999 } = {}) {
  const n = Number(value);
  assert(
    String(value ?? "").trim() !== "" &&
      Number.isInteger(n) &&
      n >= min &&
      n <= max,
    `${label} harus bilangan bulat ${min}–${max}.`,
  );
  return n;
}

export function download(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
