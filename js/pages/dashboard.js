import { readDB } from "../core/storage.js";
import { html, today, formatDate } from "../core/utils.js";
import { slotsForDate } from "../services/schedule.js";
import { initLayout, icons, $ } from "../ui/layout.js";

initLayout("index.html");
const input = $("#tanggal");
const todayBtn = $("#todayBtn");
input.value = today();

function render() {
  const db = readDB();
  const date = input.value || today();
  const isToday = date === today();
  todayBtn.hidden = isToday;

  const name = (list, id) => list.find((x) => x.id === id)?.name ?? "-";
  const journals = db.journals.filter((j) => j.date === date);
  const slots = slotsForDate(db, date).map((s) => ({
    ...s,
    journal: journals.find((j) =>
      j.slots.some((x) => x.periodId === s.period.id),
    ),
  }));
  const learning = slots.filter((s) => s.period.type === "belajar");

  $("#greeting").textContent = db.identity.teacherName
    ? `Selamat bertugas, ${db.identity.teacherName} · ${db.identity.schoolName}`
    : "Selamat datang di Jurnal Mengajar Harian";
  $("#dayTitle").textContent = `Jadwal ${formatDate(date)}`;
  $("#notice").innerHTML =
    !db.identity.teacherName ||
    !db.classes.length ||
    !db.subjects.length ||
    !db.periods.length
      ? html`<div class="card notice-card">
          <strong>Langkah Awal:</strong> Lengkapi identitas guru, daftar kelas,
          mata pelajaran, dan jam pelajaran di halaman
          <a href="pengaturan.html">Pengaturan</a>, lalu susun
          <a href="jadwal.html">Jadwal Mingguan</a>.
        </div>`
      : "";

  const stats = [
    ["Jam mengajar", learning.filter((s) => s.entry).length],
    ["Jam kosong", learning.filter((s) => !s.entry && !s.journal).length],
    [
      "Belum dijurnal",
      date > today() ? 0 : learning.filter((s) => s.entry && !s.journal).length,
    ],
    [
      "Jurnal bulan ini",
      db.journals.filter((j) => j.date.startsWith(date.slice(0, 7))).length,
    ],
  ];
  $("#stats").innerHTML = html`${stats.map(
    ([label, value]) =>
      html`<div class="card">
        <span class="muted">${label}</span><strong>${value}</strong>
      </div>`,
  )}`;

  const row = ({ period, entry, journal }) => {
    if (period.type === "istirahat")
      return html`<div class="slot break">
        <div class="slot-time">
          <strong>Istirahat</strong>
          <div class="muted">${period.start}–${period.end}</div>
        </div>
        <div>Waktu istirahat</div>
        <div></div>
      </div>`;

    const title = journal
      ? `${journal.className} · ${journal.subjectName}`
      : entry
        ? `${name(db.classes, entry.classId)} · ${name(db.subjects, entry.subjectId)}`
        : "Jam kosong";
    const same = entry
      ? learning
          .filter(
            (s) =>
              !s.journal &&
              s.entry?.classId === entry.classId &&
              s.entry.subjectId === entry.subjectId,
          )
          .map((s) => s.period.id)
      : [period.id];

    const action = journal
      ? html`<span class="badge success">
          <i data-lucide="check-circle-2"></i> Jurnal terisi
        </span>`
      : date > today()
        ? html`<span class="badge">${entry ? "Terjadwal" : "Kosong"}</span>`
        : html`<a
            class="btn btn-primary"
            href="jurnal.html?tanggal=${date}&jam=${same.join(",")}"
            ><i data-lucide="notebook-pen"></i> Isi Jurnal</a
          >`;

    return html`<div class="slot">
      <div class="slot-time">
        <strong>Jam ke-${period.jamKe}</strong>
        <div class="muted">${period.start}–${period.end}</div>
      </div>
      <div class="slot-title">
        ${title}
        ${!entry && !journal
          ? html` <span class="badge warning">Kosong</span>`
          : ""}
      </div>
      <div class="slot-action">${action}</div>
    </div>`;
  };

  $("#timeline").innerHTML = slots.length
    ? html`<div class="timeline-list">${slots.map(row)}</div>`
    : html`<p class="empty">Tidak ada jam pelajaran pada hari ini.</p>`;
  icons();
}

todayBtn.onclick = () => {
  input.value = today();
  render();
};
input.onchange = render;
window.addEventListener("storage", render);
render();
