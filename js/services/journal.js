import { readDB, transaction, upsert } from "../core/storage.js";
import { assert, text, integer, isDate, today } from "../core/utils.js";
import { slotsForDate, byStart } from "./schedule.js";

export function saveJournal(input, slotIds, id) {
  const { date, classId, subjectId } = input;
  assert(isDate(date), "Tanggal wajib diisi.");
  assert(date <= today(), "Tanggal jurnal tidak boleh di masa depan.");
  assert(slotIds.length, "Pilih minimal satu jam pelajaran.");

  transaction((db) => {
    const old = id ? db.journals.find((j) => j.id === id) : null;
    const available = slotsForDate(db, date);
    const slots = slotIds
      .map((periodId) => {
        const kept =
          old?.date === date && old.slots.find((s) => s.periodId === periodId);
        if (kept) return kept;
        const found = available.find(
          (s) => s.period.id === periodId && s.period.type === "belajar",
        );
        assert(found, "Jam pelajaran tidak tersedia pada tanggal tersebut.");
        const { jamKe, start, end } = found.period;
        return { periodId, jamKe, start, end };
      })
      .sort(byStart);

    const clash = db.journals.some(
      (j) =>
        j.id !== id &&
        j.date === date &&
        j.slots.some((a) =>
          slots.some((b) => a.start < b.end && b.start < a.end),
        ),
    );
    assert(!clash, "Sudah ada jurnal pada jam tersebut.");

    const cls = db.classes.find((c) => c.id === classId);
    const subject = db.subjects.find((s) => s.id === subjectId);
    assert(cls, "Pilih kelas.");
    assert(subject, "Pilih mata pelajaran.");

    const attendance = Object.fromEntries(
      ["hadir", "sakit", "izin", "alpa"].map((k) => [
        k,
        integer(input[k], k[0].toUpperCase() + k.slice(1), { max: 100 }),
      ]),
    );
    const sum = Object.values(attendance).reduce((a, b) => a + b, 0);
    assert(
      sum <= cls.students,
      `Total kehadiran (${sum}) melebihi jumlah siswa (${cls.students}).`,
    );

    upsert(
      db,
      "journals",
      {
        date,
        slots,
        classId,
        subjectId,
        ...attendance,
        className: old?.classId === classId ? old.className : cls.name,
        subjectName:
          old?.subjectId === subjectId ? old.subjectName : subject.name,
        materi: text(input.materi, "Materi", { max: 500 }),
        tujuan: text(input.tujuan, "Tujuan pembelajaran", {
          required: false,
          max: 1000,
        }),
        kegiatan: text(input.kegiatan, "Kegiatan pembelajaran", { max: 2000 }),
        catatan: text(input.catatan, "Catatan", { required: false, max: 1000 }),
        tindakLanjut: text(input.tindakLanjut, "Tindak lanjut", {
          required: false,
          max: 1000,
        }),
      },
      id,
    );
  });
}

export const removeJournal = (id) =>
  transaction((db) => {
    db.journals = db.journals.filter((j) => j.id !== id);
  });

export function listJournals({ month, classId, subjectId, q } = {}) {
  const keyword = (q ?? "").trim().toLowerCase();
  return readDB()
    .journals.filter(
      (j) =>
        (!month || j.date.startsWith(month)) &&
        (!classId || j.classId === classId) &&
        (!subjectId || j.subjectId === subjectId) &&
        (!keyword ||
          [j.materi, j.tujuan, j.kegiatan, j.catatan, j.tindakLanjut]
            .join(" ")
            .toLowerCase()
            .includes(keyword)),
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.slots[0].start.localeCompare(b.slots[0].start),
    );
}

const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

export function totals(list) {
  const slots = list.flatMap((j) => j.slots);
  const total = slots.reduce(
    (sum, s) => sum + minutes(s.end) - minutes(s.start),
    0,
  );
  return {
    count: list.length,
    jp: slots.length,
    days: new Set(list.map((j) => j.date)).size,
    duration: `${Math.floor(total / 60)} jam ${total % 60} menit`,
  };
}
