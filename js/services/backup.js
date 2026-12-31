import { readDB, writeDB, COLLECTIONS } from "../core/storage.js";
import { assert, isDate, isTime, today, download } from "../core/utils.js";

const APP = "jurnal-guru-sd";
const str = (v) => typeof v === "string";
const num = (v) => Number.isInteger(v) && v >= 0;
const RULES = {
  classes: (x) => str(x.name) && num(x.students),
  subjects: (x) => str(x.name),
  periods: (x) =>
    ["belajar", "istirahat"].includes(x.type) &&
    isTime(x.start) &&
    isTime(x.end) &&
    Array.isArray(x.days) &&
    x.days.every(num),
  schedules: (x) =>
    num(x.day) &&
    [x.periodId, x.classId, x.subjectId].every(str) &&
    isDate(x.validFrom) &&
    (x.validTo === null || isDate(x.validTo)),
  journals: (x) =>
    isDate(x.date) &&
    [
      x.classId,
      x.className,
      x.subjectId,
      x.subjectName,
      x.materi,
      x.tujuan,
      x.kegiatan,
      x.catatan,
      x.tindakLanjut,
    ].every(str) &&
    [x.hadir, x.sakit, x.izin, x.alpa].every(num) &&
    Array.isArray(x.slots) &&
    x.slots.length > 0 &&
    x.slots.every(
      (s) =>
        s &&
        str(s.periodId) &&
        num(s.jamKe) &&
        isTime(s.start) &&
        isTime(s.end),
    ),
};

export function exportBackup(prefix = "backup-jurnal") {
  const payload = {
    app: APP,
    version: 1,
    exportedAt: new Date().toISOString(),
    data: readDB(),
  };
  download(
    new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
    `${prefix}-${today()}.json`,
  );
}

export function parseBackup(content) {
  let payload;
  try {
    payload = JSON.parse(content);
  } catch {
    assert(false, "File bukan JSON yang valid.");
  }
  assert(
    payload?.app === APP && payload.version === 1,
    "Bukan file backup aplikasi ini.",
  );
  const { data } = payload;
  assert(
    data?.identity && typeof data.identity === "object",
    "Identitas tidak valid.",
  );
  COLLECTIONS.forEach((name) => {
    assert(Array.isArray(data[name]), `Data ${name} tidak ada.`);
    assert(
      data[name].every((x) => x && str(x.id) && RULES[name](x)),
      `Data ${name} tidak valid.`,
    );
    assert(
      new Set(data[name].map((x) => x.id)).size === data[name].length,
      `ID ganda pada ${name}.`,
    );
  });
  return data;
}

export const restoreBackup = (data) => writeDB(data);
