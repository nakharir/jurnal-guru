import { transaction, upsert } from "../core/storage.js";
import { assert, text, integer, isTime, today } from "../core/utils.js";

const unique = (list, id, name) =>
  assert(
    !list.some(
      (x) =>
        x.id !== id &&
        !x.archived &&
        x.name.toLowerCase() === name.toLowerCase(),
    ),
    `"${name}" sudah ada.`,
  );

export function saveIdentity(input) {
  const fields = {
    teacherName: ["Nama guru", true],
    teacherNip: ["NIP", false],
    schoolName: ["Nama sekolah", true],
    npsn: ["NPSN", false],
    address: ["Alamat", false],
    principalName: ["Kepala sekolah", false],
    principalNip: ["NIP kepala sekolah", false],
    academicYear: ["Tahun ajaran", true],
    semester: ["Semester", true],
  };
  const data = Object.fromEntries(
    Object.entries(fields).map(([key, [label, required]]) => [
      key,
      text(input[key], label, { required, max: 200 }),
    ]),
  );
  transaction((db) => {
    db.identity = data;
  });
}

export function saveClass(input, id) {
  const name = text(input.name, "Nama kelas", { max: 30 });
  const students = integer(input.students, "Jumlah siswa", {
    min: 1,
    max: 100,
  });
  transaction((db) => {
    unique(db.classes, id, name);
    upsert(db, "classes", { name, students }, id);
  });
}

export function saveSubject(input, id) {
  const name = text(input.name, "Nama mata pelajaran", { max: 80 });
  transaction((db) => {
    unique(db.subjects, id, name);
    upsert(db, "subjects", { name }, id);
  });
}

export function savePeriod(input, id) {
  const type = input.type === "istirahat" ? "istirahat" : "belajar";
  const jamKe =
    type === "belajar"
      ? integer(input.jamKe, "Jam ke", { min: 1, max: 20 })
      : null;
  const { start, end } = input;
  const days = input.days.map(Number);
  assert(
    isTime(start) && isTime(end) && start < end,
    "Jam selesai harus setelah jam mulai.",
  );
  assert(days.length, "Pilih minimal satu hari.");

  transaction((db) => {
    const others = db.periods.filter(
      (p) => p.id !== id && !p.archived && p.days.some((d) => days.includes(d)),
    );
    assert(
      !others.some((p) => start < p.end && p.start < end),
      "Waktu bertabrakan dengan jam lain di hari yang sama.",
    );
    assert(
      jamKe === null || !others.some((p) => p.jamKe === jamKe),
      `Jam ke-${jamKe} sudah ada di hari tersebut.`,
    );
    const active = db.schedules.filter(
      (s) => s.periodId === id && (!s.validTo || s.validTo >= today()),
    );
    assert(
      active.every((s) => type === "belajar" && days.includes(s.day)),
      "Hari/jenis ini masih dipakai jadwal aktif. Akhiri jadwalnya dahulu.",
    );
    upsert(db, "periods", { type, jamKe, start, end, days }, id);
  });
}

// Data yang pernah dipakai hanya diarsipkan agar riwayat tetap utuh.
export function removeMaster(collection, id) {
  const field = {
    classes: "classId",
    subjects: "subjectId",
    periods: "periodId",
  }[collection];
  return transaction((db) => {
    const schedules = db.schedules.filter((s) => s[field] === id);
    assert(
      !schedules.some((s) => !s.validTo || s.validTo >= today()),
      "Masih dipakai jadwal aktif. Akhiri jadwalnya dahulu.",
    );
    const inJournal = db.journals.some((j) =>
      collection === "periods"
        ? j.slots.some((x) => x.periodId === id)
        : j[field] === id,
    );
    if (schedules.length || inJournal) {
      db[collection].find((x) => x.id === id).archived = true;
      return "Data diarsipkan.";
    }
    db[collection] = db[collection].filter((x) => x.id !== id);
    return "Data dihapus.";
  });
}
