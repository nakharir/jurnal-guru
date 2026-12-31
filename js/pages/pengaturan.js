import { readDB } from "../core/storage.js";
import { html, DAYS } from "../core/utils.js";
import {
  saveIdentity,
  saveClass,
  saveSubject,
  savePeriod,
  removeMaster,
} from "../services/master.js";
import {
  exportBackup,
  parseBackup,
  restoreBackup,
} from "../services/backup.js";
import { byStart } from "../services/schedule.js";
import { initLayout, icons, $ } from "../ui/layout.js";
import { openModal, confirmDialog, toast } from "../ui/modal.js";

initLayout("pengaturan.html");

const IDENTITY = [
  ["teacherName", "Nama guru *", "Contoh: Siti Aminah, S.Pd."],
  ["teacherNip", "NIP guru", "Opsional"],
  ["schoolName", "Nama sekolah *", "Contoh: SD Negeri 1 Harapan"],
  ["npsn", "NPSN", "Opsional"],
  ["address", "Alamat sekolah", "Opsional"],
  ["principalName", "Nama kepala sekolah", "Opsional"],
  ["principalNip", "NIP kepala sekolah", "Opsional"],
  ["academicYear", "Tahun ajaran *", "Contoh: 2026/2027"],
  ["semester", "Semester (Ganjil/Genap) *", "Ganjil atau Genap"],
];

function renderIdentity() {
  const { identity } = readDB();
  $("#identity").innerHTML = html`
    <p class="field-hint full">Kolom bertanda * wajib diisi.</p>
    ${IDENTITY.map(
      ([key, label, placeholder]) =>
        html`<label
          >${label}<input
            name="${key}"
            value="${identity[key]}"
            placeholder="${placeholder}"
            maxlength="200"
        /></label>`,
    )}
    <div class="full">
      <button class="btn btn-primary">
        <i data-lucide="save"></i> Simpan Identitas
      </button>
    </div>
  `;
}

$("#identity").onsubmit = (event) => {
  event.preventDefault();
  try {
    saveIdentity(Object.fromEntries(new FormData(event.target)));
    toast("Identitas berhasil disimpan.");
  } catch (error) {
    toast(error.message, "error");
  }
};

const MASTERS = {
  classes: {
    title: "Daftar Kelas",
    summary: (c) => ({
      title: `Kelas ${c.name}`,
      subtitle: `${c.students} siswa`,
    }),
    fields: (c) =>
      html`<label
          >Nama kelas *<input
            name="name"
            value="${c.name}"
            placeholder="Contoh: 4A"
        /></label>
        <label
          >Jumlah siswa *<input
            type="number"
            name="students"
            min="1"
            max="100"
            value="${c.students}"
        /></label>`,
    save: (data, id) => saveClass(Object.fromEntries(data), id),
  },
  subjects: {
    title: "Mata Pelajaran",
    summary: (s) => ({
      title: s.name,
      subtitle: "",
    }),
    fields: (s) =>
      html`<label class="full"
        >Nama mata pelajaran *<input
          name="name"
          value="${s.name}"
          placeholder="Contoh: Matematika"
      /></label>`,
    save: (data, id) => saveSubject(Object.fromEntries(data), id),
  },
  periods: {
    title: "Jam Pelajaran",
    summary: (p) => ({
      title:
        p.type === "belajar"
          ? `Jam ke-${p.jamKe} (${p.start}–${p.end})`
          : `Istirahat (${p.start}–${p.end})`,
      subtitle: p.days.map((d) => DAYS[d - 1]).join(", "),
    }),
    fields: (p) =>
      html`<label
          >Jenis *<select name="type">
            <option value="belajar">Belajar</option>
            <option
              value="istirahat"
              ${p.type === "istirahat" ? "selected" : ""}
            >
              Istirahat
            </option>
          </select></label
        >
        <label
          >Jam ke (kosongkan jika istirahat)<input
            type="number"
            name="jamKe"
            min="1"
            max="20"
            value="${p.jamKe}"
        /></label>
        <label
          >Jam mulai *<input type="time" name="start" value="${p.start}"
        /></label>
        <label
          >Jam selesai *<input type="time" name="end" value="${p.end}"
        /></label>
        <div class="full">
          <label>Hari berlaku *</label>
          <div class="checks">
            ${DAYS.map(
              (d, i) =>
                html`<label
                  ><input
                    type="checkbox"
                    name="days"
                    value="${i + 1}"
                    ${(p.days ?? [1, 2, 3, 4, 5, 6]).includes(i + 1)
                      ? "checked"
                      : ""}
                  /><span>${d}</span></label
                >`,
            )}
          </div>
        </div>`,
    save: (data, id) =>
      savePeriod(
        { ...Object.fromEntries(data), days: data.getAll("days") },
        id,
      ),
  },
};

function renderMaster(key) {
  const config = MASTERS[key];
  const items = readDB()
    [key].filter((x) => !x.archived)
    .sort(
      key === "periods"
        ? byStart
        : (a, b) => a.name.localeCompare(b.name, "id", { numeric: true }),
    );
  $(`#${key}`).innerHTML = html`<div class="section-head">
      <h2>${config.title}</h2>
      <button class="btn" data-add>
        <i data-lucide="plus"></i> Tambah
      </button>
    </div>
    ${items.length
      ? html`<div class="item-list">
          ${items.map((item) => {
            const info = config.summary(item);
            return html`<div class="item-card">
              <div class="item-card-head">
                <div>
                  <div class="item-card-title">${info.title}</div>
                  ${info.subtitle
                    ? html`<div class="muted">${info.subtitle}</div>`
                    : ""}
                </div>
                <div class="actions">
                  <button class="btn btn-sm" data-edit="${item.id}">
                    <i data-lucide="pencil"></i> Ubah
                  </button>
                  <button
                    class="btn btn-sm btn-danger-outline"
                    data-delete="${item.id}"
                  >
                    <i data-lucide="trash-2"></i> Hapus
                  </button>
                </div>
              </div>
            </div>`;
          })}
        </div>`
      : html`<p class="empty">Belum ada data.</p>`}`;
  icons();
}

Object.keys(MASTERS).forEach((key) => {
  const config = MASTERS[key];
  const form = (item = {}) =>
    openModal({
      title: `${item.id ? "Ubah" : "Tambah"} ${config.title}`,
      body: html`<div class="form-grid">${config.fields(item)}</div>`,
      onSubmit: (data) => {
        config.save(data, item.id);
        renderMaster(key);
        toast("Data berhasil disimpan.");
      },
    });

  $(`#${key}`).addEventListener("click", async (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const { edit, delete: del } = button.dataset;
    if (button.hasAttribute("data-add")) form();
    if (edit) form(readDB()[key].find((x) => x.id === edit));
    if (del && (await confirmDialog("Hapus data ini?"))) {
      try {
        toast(removeMaster(key, del));
        renderMaster(key);
      } catch (error) {
        toast(error.message, "error");
      }
    }
  });
});

function renderAll() {
  renderIdentity();
  Object.keys(MASTERS).forEach(renderMaster);
  icons();
}

$("#backup").onclick = () => {
  try {
    exportBackup();
    toast("File cadangan berhasil diunduh.");
  } catch (error) {
    toast(error.message, "error");
  }
};

$("#restore").onchange = async (event) => {
  const [file] = event.target.files;
  event.target.value = "";
  if (!file) return;
  try {
    const data = parseBackup(await file.text());
    const ok = await confirmDialog(
      `Seluruh data saat ini akan diganti dengan isi "${file.name}" (${data.journals.length} jurnal, ${data.schedules.length} jadwal). Data saat ini akan diunduh dulu sebagai cadangan.`,
      "Pulihkan",
    );
    if (!ok) return;
    try {
      exportBackup("sebelum-restore");
    } catch {
      /* data lama rusak: tetap lanjut memulihkan */
    }
    restoreBackup(data);
    renderAll();
    toast("Data berhasil dipulihkan.");
  } catch (error) {
    toast(error.message, "error");
  }
};

renderAll();
