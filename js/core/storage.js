import { uid } from "./utils.js";

const KEY = "jurnalGuruSD.v1";
export const COLLECTIONS = [
  "classes",
  "subjects",
  "periods",
  "schedules",
  "journals",
];
const emptyDB = () => ({
  identity: {},
  classes: [],
  subjects: [],
  periods: [],
  schedules: [],
  journals: [],
});

export function readDB() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return emptyDB();
  try {
    return { ...emptyDB(), ...JSON.parse(raw) };
  } catch {
    throw new Error(
      "Data tersimpan rusak dan tidak ditimpa. Pulihkan dari file backup.",
    );
  }
}

export function writeDB(db) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    throw new Error(
      "Gagal menyimpan. Penyimpanan browser penuh atau diblokir.",
    );
  }
}

// Semua perubahan lewat sini: jika fn melempar error, tidak ada yang tersimpan.
export function transaction(fn) {
  const db = readDB();
  const result = fn(db);
  writeDB(db);
  return result;
}

export function upsert(db, collection, data, id) {
  const now = new Date().toISOString();
  if (id) {
    const item = db[collection].find((x) => x.id === id);
    if (!item) throw new Error("Data tidak ditemukan.");
    return Object.assign(item, data, { updatedAt: now });
  }
  const item = { id: uid(), ...data, createdAt: now, updatedAt: now };
  db[collection].push(item);
  return item;
}
