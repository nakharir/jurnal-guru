import { readDB } from "../core/storage.js";
import { assert, formatDate, formatMonth, today } from "../core/utils.js";
import { listJournals, totals } from "./journal.js";

const COLUMNS = [
  ["No", 5, (j, i) => i + 1],
  ["Hari/Tanggal", 24, (j) => formatDate(j.date)],
  ["Jam Ke", 9, (j) => j.slots.map((s) => s.jamKe).join(", ")],
  ["Waktu", 14, (j) => j.slots.map((s) => `${s.start}-${s.end}`).join("\n")],
  ["Kelas", 9, (j) => j.className],
  ["Mata Pelajaran", 18, (j) => j.subjectName],
  ["Materi", 25, (j) => j.materi],
  ["Tujuan Pembelajaran", 30, (j) => j.tujuan],
  ["Kegiatan Pembelajaran", 40, (j) => j.kegiatan],
  [
    "H / S / I / A",
    14,
    (j) => `${j.hadir} / ${j.sakit} / ${j.izin} / ${j.alpa}`,
  ],
  ["Catatan/Refleksi", 28, (j) => j.catatan],
  ["Tindak Lanjut", 24, (j) => j.tindakLanjut],
];

export function exportMonth(month) {
  assert(window.XLSX, "Pustaka Excel belum termuat. Periksa koneksi internet.");
  const list = listJournals({ month });
  assert(list.length, "Tidak ada jurnal pada bulan ini.");
  const { identity: id } = readDB();
  assert(
    id.teacherName && id.schoolName,
    "Lengkapi identitas guru dan sekolah dahulu.",
  );

  const info = [
    ["Nama Sekolah", id.schoolName],
    ["NPSN", id.npsn],
    ["Alamat", id.address],
    ["Nama Guru", id.teacherName],
    ["NIP", id.teacherNip],
    ["Tahun Ajaran / Semester", `${id.academicYear} / ${id.semester}`],
    ["Bulan", formatMonth(month)],
  ];
  const rows = [["JURNAL MENGAJAR GURU"], []];
  info.forEach(([label, value]) => rows.push([label, "", value || "-"]));
  rows.push([]);
  const headerRow = rows.length;
  rows.push(COLUMNS.map((c) => c[0]));
  list.forEach((j, i) => rows.push(COLUMNS.map((c) => c[2](j, i))));
  const lastDataRow = rows.length - 1;

  const sum = totals(list);
  rows.push(
    [],
    ["Total Jurnal", "", sum.count],
    ["Total Jam Mengajar", "", `${sum.jp} JP (${sum.duration})`],
  );
  const totalStart = lastDataRow + 2;
  rows.push([]);
  const sign = (left, right) => {
    const row = Array(COLUMNS.length).fill("");
    row[1] = left;
    row[8] = right;
    rows.push(row);
  };
  sign("Mengetahui,", formatDate(today()));
  sign("Kepala Sekolah", "Guru");
  rows.push([], [], []);
  sign(id.principalName || "(....................)", id.teacherName);
  sign(`NIP. ${id.principalNip || "-"}`, `NIP. ${id.teacherNip || "-"}`);

  const ws = XLSX.utils.aoa_to_sheet(rows);
  const style = (r, c, s) => {
    const ref = XLSX.utils.encode_cell({ r, c });
    ws[ref] ??= { t: "s", v: "" };
    ws[ref].s = s;
  };
  const thin = { style: "thin", color: { rgb: "94A3B8" } };
  const border = { top: thin, bottom: thin, left: thin, right: thin };

  style(0, 0, {
    font: { bold: true, sz: 16 },
    alignment: { horizontal: "center" },
  });
  for (let r = headerRow; r <= lastDataRow; r++) {
    COLUMNS.forEach((_, c) =>
      style(
        r,
        c,
        r === headerRow
          ? {
              font: { bold: true, color: { rgb: "FFFFFF" } },
              fill: { fgColor: { rgb: "1D4ED8" } },
              border,
              alignment: {
                horizontal: "center",
                vertical: "center",
                wrapText: true,
              },
            }
          : {
              border,
              alignment: {
                vertical: "top",
                wrapText: true,
                horizontal: [0, 2, 4, 9].includes(c) ? "center" : "left",
              },
            },
      ),
    );
  }
  [totalStart, totalStart + 1].forEach((r) =>
    [0, 1, 2, 3].forEach((c) => style(r, c, { font: { bold: true }, border })),
  );

  const merge = (r, from, to) => ({ s: { r, c: from }, e: { r, c: to } });
  ws["!merges"] = [
    merge(0, 0, COLUMNS.length - 1),
    ...info.flatMap((_, i) => [merge(i + 2, 0, 1), merge(i + 2, 2, 6)]),
    ...[totalStart, totalStart + 1].flatMap((r) => [
      merge(r, 0, 1),
      merge(r, 2, 3),
    ]),
  ];
  ws["!cols"] = COLUMNS.map((c) => ({ wch: c[1] }));

  // Perkiraan tinggi baris agar teks panjang terbaca.
  ws["!rows"] = [];
  for (let r = headerRow + 1; r <= lastDataRow; r++) {
    const lines = Math.max(
      ...rows[r].map((v, c) =>
        String(v)
          .split("\n")
          .reduce(
            (n, line) =>
              n + Math.max(1, Math.ceil(line.length / COLUMNS[c][1])),
            0,
          ),
      ),
    );
    ws["!rows"][r] = { hpt: Math.min(400, Math.max(20, lines * 15)) };
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `Jurnal ${month}`);
  const safeName = id.teacherName.replace(/[^\p{L}\p{N}]+/gu, "_");
  XLSX.writeFile(wb, `Jurnal_Mengajar_${month}_${safeName}.xlsx`);
}
