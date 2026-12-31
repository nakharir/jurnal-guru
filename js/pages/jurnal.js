import { readDB } from "../core/storage.js";
import { html, today, formatDate } from "../core/utils.js";
import { slotsForDate } from "../services/schedule.js";
import {
  saveJournal,
  removeJournal,
  listJournals,
} from "../services/journal.js";
import { initLayout, icons, $ } from "../ui/layout.js";
import { openModal, confirmDialog, options, toast } from "../ui/modal.js";

initLayout("jurnal.html");
const filters = $("#filters");
filters.month.value = today().slice(0, 7);
const db0 = readDB();
filters.classId.innerHTML = options(db0.classes, "", "Semua kelas");
filters.subjectId.innerHTML = options(db0.subjects, "", "Semua mapel");

function render() {
  const list = listJournals(
    Object.fromEntries(new FormData(filters)),
  ).reverse();

  $("#list").innerHTML = !list.length
    ? html`<p class="empty">
        Belum ada jurnal yang cocok dengan pencarian atau filter.
      </p>`
    : html`<div class="section-head">
          <h2>Daftar Jurnal (${list.length})</h2>
        </div>
        <div class="item-list">
          ${list.map(
            (j) => html`<article class="item-card">
              <div class="item-card-head">
                <div>
                  <div class="item-card-title">
                    ${j.className} · ${j.subjectName}
                  </div>
                  <div class="muted">${formatDate(j.date)}</div>
                </div>
                <span class="badge">
                  Jam ke-${j.slots.map((s) => s.jamKe).join(", ")}
                </span>
              </div>
              <div class="item-card-body">
                <strong>Materi:</strong> ${j.materi}
              </div>
              <div class="item-card-foot">
                <div class="muted">
                  Hadir: <strong>${j.hadir}</strong> · Sakit:
                  <strong>${j.sakit}</strong> · Izin:
                  <strong>${j.izin}</strong> · Alpa: <strong>${j.alpa}</strong>
                </div>
                <div class="actions">
                  <button class="btn btn-sm" data-detail="${j.id}">
                    <i data-lucide="eye"></i> Detail
                  </button>
                  <button class="btn btn-sm" data-edit="${j.id}">
                    <i data-lucide="pencil"></i> Ubah
                  </button>
                  <button
                    class="btn btn-sm btn-danger-outline"
                    data-delete="${j.id}"
                  >
                    <i data-lucide="trash-2"></i> Hapus
                  </button>
                </div>
              </div>
            </article>`,
          )}
        </div>`;
  icons();
}

function openDetail(j) {
  const row = (label, value) =>
    html`<div class="detail-row">
      <div class="detail-label">${label}</div>
      <div class="detail-value">${value || "-"}</div>
    </div>`;

  openModal({
    title: "Detail Jurnal Mengajar",
    submitText: "Ubah Jurnal",
    cancelText: "Tutup",
    body: html`<div class="detail-list">
      ${row("Tanggal", formatDate(j.date))}
      ${row(
        "Jam Pelajaran",
        j.slots
          .map((s) => `Jam ke-${s.jamKe} (${s.start}–${s.end})`)
          .join(", "),
      )}
      ${row("Kelas & Mata Pelajaran", `${j.className} · ${j.subjectName}`)}
      ${row("Materi", j.materi)}
      ${row("Tujuan Pembelajaran", j.tujuan)}
      ${row("Kegiatan Pembelajaran", j.kegiatan)}
      ${row(
        "Kehadiran Siswa",
        `Hadir: ${j.hadir} · Sakit: ${j.sakit} · Izin: ${j.izin} · Alpa: ${j.alpa}`,
      )}
      ${row("Catatan / Refleksi", j.catatan)}
      ${row("Tindak Lanjut", j.tindakLanjut)}
    </div>`,
    onSubmit: () => {
      setTimeout(() => openForm({ journal: j }), 0);
    },
  });
}

function openForm({ journal, date = today(), slotIds = [] } = {}) {
  const db = readDB();
  const j = journal ?? {};
  const active = (list, id) => list.filter((x) => !x.archived || x.id === id);
  const area = (name, label, max, placeholder = "") =>
    html`<label class="full"
      >${label}<textarea
        name="${name}"
        maxlength="${max}"
        placeholder="${placeholder}"
      >${j[name]}</textarea>
    </label>`;

  const dialog = openModal({
    title: journal ? "Ubah Jurnal Mengajar" : "Isi Jurnal Mengajar",
    submitText: "Simpan Jurnal",
    body: html`<div class="form-grid">
      <p class="field-hint full">Kolom bertanda * wajib diisi.</p>
      <label class="full"
        >Tanggal *<input
          type="date"
          name="date"
          value="${j.date ?? date}"
          max="${today()}"
      /></label>
      <div class="full">
        <label>Jam pelajaran *</label>
        <div class="checks" id="slots"></div>
      </div>
      <label
        >Kelas *<select name="classId">
          ${options(active(db.classes, j.classId), j.classId, "Pilih kelas…")}
        </select></label
      >
      <label
        >Mata pelajaran *<select name="subjectId">
          ${options(
            active(db.subjects, j.subjectId),
            j.subjectId,
            "Pilih mata pelajaran…",
          )}
        </select></label
      >
      ${area(
        "materi",
        "Materi pokok *",
        500,
        "Contoh: Pecahan sederhana, membaca nyaring…",
      )}
      ${area(
        "tujuan",
        "Tujuan pembelajaran",
        1000,
        "Opsional: tujuan yang ingin dicapai siswa",
      )}
      ${area(
        "kegiatan",
        "Kegiatan pembelajaran *",
        2000,
        "Ceritakan kegiatan belajar dari awal sampai akhir",
      )}
      <div class="full">
        <label>Kehadiran siswa</label>
        <div class="attendance-grid">
          ${["hadir", "sakit", "izin", "alpa"].map(
            (k) =>
              html`<label
                >${k[0].toUpperCase() + k.slice(1)}<input
                  type="number"
                  name="${k}"
                  min="0"
                  max="100"
                  value="${j[k] ?? 0}"
              /></label>`,
          )}
        </div>
      </div>
      ${area(
        "catatan",
        "Catatan / refleksi",
        1000,
        "Opsional: hal penting atau kendala saat mengajar",
      )}
      ${area(
        "tindakLanjut",
        "Tindak lanjut",
        1000,
        "Opsional: PR, remedial, atau rencana pertemuan berikutnya",
      )}
    </div>`,
    onSubmit: (data) => {
      saveJournal(Object.fromEntries(data), data.getAll("slot"), journal?.id);
      filters.month.value = data.get("date").slice(0, 7);
      render();
      toast("Jurnal berhasil disimpan.");
    },
  });

  const form = dialog.querySelector("form");
  const box = dialog.querySelector("#slots");
  const autofill = (entry) => {
    if (!entry) return;
    if (!form.classId.value) form.classId.value = entry.classId;
    if (!form.subjectId.value) form.subjectId.value = entry.subjectId;
    if (!journal) {
      const cls = db.classes.find((c) => c.id === form.classId.value);
      if (cls && form.hadir.value === "0") form.hadir.value = cls.students;
    }
  };

  function drawSlots(checked) {
    const day = form.date.value;
    if (!day) {
      box.textContent = "Pilih tanggal terlebih dahulu.";
      return;
    }
    const map = new Map(
      slotsForDate(db, day)
        .filter((s) => s.period.type === "belajar")
        .map((s) => [
          s.period.id,
          { ...s.period, periodId: s.period.id, entry: s.entry },
        ]),
    );
    if (journal?.date === day)
      journal.slots.forEach((s) =>
        map.set(s.periodId, { ...map.get(s.periodId), ...s }),
      );
    const slots = [...map.values()].sort((a, b) =>
      a.start.localeCompare(b.start),
    );
    box.innerHTML = slots.length
      ? html`${slots.map(
          (s) =>
            html`<label>
              <input
                type="checkbox"
                name="slot"
                value="${s.periodId}"
                ${checked.includes(s.periodId) ? "checked" : ""}
              />
              <span>
                Jam ke-${s.jamKe} (${s.start}–${s.end})
                ${s.entry ? "" : "· kosong"}
              </span>
            </label>`,
        )}`
      : html`<span class="muted"
          >Tidak ada jam pelajaran pada hari ini.</span
        >`;
    box.onchange = (e) => {
      if (e.target.checked) autofill(map.get(e.target.value)?.entry);
    };
    checked.forEach((id) => autofill(map.get(id)?.entry));
  }

  form.date.onchange = () => drawSlots([]);
  drawSlots(journal ? journal.slots.map((s) => s.periodId) : slotIds);
}

$("#add").onclick = () => openForm();
filters.oninput = render;
filters.onsubmit = (e) => e.preventDefault();
$("#list").addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const { detail, edit, delete: del } = button.dataset;
  if (detail) {
    const journal = readDB().journals.find((j) => j.id === detail);
    if (journal) openDetail(journal);
  }
  if (edit) openForm({ journal: readDB().journals.find((j) => j.id === edit) });
  if (del && (await confirmDialog("Hapus jurnal ini secara permanen?"))) {
    removeJournal(del);
    render();
    toast("Jurnal dihapus.");
  }
});

render();
const params = new URLSearchParams(location.search);
if (params.has("tanggal")) {
  openForm({
    date: params.get("tanggal"),
    slotIds: (params.get("jam") ?? "").split(",").filter(Boolean),
  });
  history.replaceState(null, "", location.pathname);
}
