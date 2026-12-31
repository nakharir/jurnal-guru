import { transaction, upsert } from "../core/storage.js";
import {
  assert,
  isDate,
  dayOf,
  addDays,
  today,
  formatDate,
} from "../core/utils.js";

export const isValidOn = (s, date) =>
  s.validFrom <= date && (!s.validTo || date <= s.validTo);
export const byStart = (a, b) => a.start.localeCompare(b.start);

// Daftar jam pada suatu tanggal. entry === null berarti jam kosong.
export function slotsForDate(db, date) {
  const day = dayOf(date);
  const entries = db.schedules.filter(
    (s) => s.day === day && isValidOn(s, date),
  );
  return db.periods
    .filter(
      (p) =>
        entries.some((e) => e.periodId === p.id) ||
        (!p.archived && p.days.includes(day)),
    )
    .sort(byStart)
    .map((period) => ({
      period,
      entry: entries.find((e) => e.periodId === period.id) ?? null,
    }));
}

export function saveSchedule(input, id) {
  const day = Number(input.day);
  const { periodId, classId, subjectId, validFrom } = input;
  assert(isDate(validFrom), "Tanggal berlaku wajib diisi.");

  transaction((db) => {
    const period = db.periods.find((p) => p.id === periodId);
    assert(
      period &&
        !period.archived &&
        period.type === "belajar" &&
        period.days.includes(day),
      "Jam pelajaran tidak valid.",
    );
    assert(
      db.classes.some((c) => c.id === classId && !c.archived),
      "Pilih kelas.",
    );
    assert(
      db.subjects.some((s) => s.id === subjectId && !s.archived),
      "Pilih mata pelajaran.",
    );

    const old = id ? db.schedules.find((s) => s.id === id) : null;
    const validTo = old?.validTo ?? null;
    assert(
      !validTo || validFrom <= validTo,
      "Tanggal melewati masa berlaku jadwal ini.",
    );

    const clash = db.schedules.find(
      (s) =>
        s.id !== id &&
        s.day === day &&
        s.periodId === periodId &&
        validFrom <= (s.validTo ?? "9999-12-31") &&
        s.validFrom <= (validTo ?? "9999-12-31"),
    );
    if (clash)
      assert(
        false,
        `Bentrok dengan jadwal yang berlaku mulai ${formatDate(clash.validFrom)}.`,
      );

    const data = { day, periodId, classId, subjectId, validFrom, validTo };
    if (!old) upsert(db, "schedules", data);
    else if (validFrom <= old.validFrom) upsert(db, "schedules", data, id);
    else {
      // Versi lama ditutup, versi baru dibuat: riwayat tidak hilang.
      upsert(db, "schedules", { validTo: addDays(validFrom, -1) }, id);
      upsert(db, "schedules", data);
    }
  });
}

export function endSchedule(id) {
  transaction((db) => {
    const s = db.schedules.find((x) => x.id === id);
    assert(s, "Jadwal tidak ditemukan.");
    if (s.validFrom >= today())
      db.schedules = db.schedules.filter((x) => x.id !== id);
    else upsert(db, "schedules", { validTo: addDays(today(), -1) }, id);
  });
}
