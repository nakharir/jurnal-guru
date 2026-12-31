import { readDB } from "../core/storage.js";
import { html, DAYS, today, dayOf, formatDate } from "../core/utils.js";
import {
  isValidOn,
  byStart,
  saveSchedule,
  endSchedule,
} from "../services/schedule.js";
import { initLayout, icons, $ } from "../ui/layout.js";
import { openModal, confirmDialog, options, toast } from "../ui/modal.js";

initLayout("jadwal.html");
const input = $("#tanggal");
input.value = today();
const todayDay = dayOf(today());
let activeDay = todayDay >= 1 && todayDay <= 6 ? todayDay : 1;

function render() {
  const db = readDB();
  const date = input.value || today();
  const entries = db.schedules.filter((s) => isValidOn(s, date));
  const periods = db.periods
    .filter((p) => !p.archived || entries.some((e) => e.periodId === p.id))
    .sort(byStart);
  const name = (list, id) => list.find((x) => x.id === id)?.name ?? "-";

  if (!periods.length) {
    const emptyMsg = html`<p class="empty">
      Belum ada jam pelajaran. <a href="pengaturan.html">Atur di Pengaturan</a>.
    </p>`;
    $("#grid").innerHTML = emptyMsg;
    $("#mobile-schedule").innerHTML = html`<div class="card">${emptyMsg}</div>`;
    return;
  }

  const lessonActions = (entry) => {
    const ended = entry.validTo && entry.validTo < today();
    if (ended) return html`<span class="badge">Riwayat</span>`;
    return html`<div class="actions">
      <button class="btn btn-sm" data-edit="${entry.id}">
        <i data-lucide="pencil"></i> Ubah
      </button>
      <button class="btn btn-sm btn-danger-outline" data-end="${entry.id}">
        <i data-lucide="trash-2"></i> Hapus
      </button>
    </div>`;
  };

  const cell = (period, day) => {
    const entry = entries.find(
      (e) => e.periodId === period.id && e.day === day,
    );
    if (!entry && !period.days.includes(day))
      return html`<td class="break-cell">–</td>`;
    if (period.type === "istirahat")
      return html`<td class="break-cell">Istirahat</td>`;
    if (!entry)
      return html`<td>
        <button class="free" data-add="${period.id}" data-day="${day}">
          + Isi Jadwal
        </button>
      </td>`;
    return html`<td>
      <div class="lesson">
        <strong>${name(db.subjects, entry.subjectId)}</strong>
        <div>${name(db.classes, entry.classId)}</div>
        ${lessonActions(entry)}
      </div>
    </td>`;
  };

  const freeCount = (day) =>
    periods.filter(
      (p) =>
        p.type === "belajar" &&
        p.days.includes(day) &&
        !entries.some((e) => e.periodId === p.id && e.day === day),
    ).length;

  $("#grid").innerHTML = html`<table>
    <thead>
      <tr>
        <th>Jam</th>
        ${DAYS.map(
          (d, i) =>
            html`<th>${d}<br /><small>${freeCount(i + 1)} kosong</small></th>`,
        )}
      </tr>
    </thead>
    <tbody>
      ${periods.map(
        (p) =>
          html`<tr>
            <td>
              <strong
                >${p.type === "belajar" ? `Jam ke-${p.jamKe}` : "Istirahat"}</strong
              >
              <div class="muted">${p.start}–${p.end}</div>
            </td>
            ${DAYS.map((_, i) => cell(p, i + 1))}
          </tr>`,
      )}
    </tbody>
  </table>`;

  const dayPeriods = periods.filter(
    (p) =>
      p.days.includes(activeDay) ||
      entries.some((e) => e.periodId === p.id && e.day === activeDay),
  );

  $("#mobile-schedule").innerHTML = html`
    <div class="day-tabs" role="tablist" aria-label="Pilih hari">
      ${DAYS.map((d, i) => {
        const dayNum = i + 1;
        const free = freeCount(dayNum);
        return html`<button
          type="button"
          class="day-tab ${activeDay === dayNum ? "active" : ""}"
          data-select-day="${dayNum}"
          role="tab"
          aria-selected="${activeDay === dayNum ? "true" : "false"}"
        >
          <span>${d}</span>
          <small>${free ? `${free} kosong` : "Penuh"}</small>
        </button>`;
      })}
    </div>
    <div class="card">
      <h2>Jadwal Hari ${DAYS[activeDay - 1]}</h2>
      <div class="item-list">
        ${dayPeriods.length
          ? dayPeriods.map((p) => {
              const entry = entries.find(
                (e) => e.periodId === p.id && e.day === activeDay,
              );
              if (p.type === "istirahat") {
                return html`<div class="item-card break-cell">
                  <strong>Istirahat</strong>
                  <span class="muted">${p.start}–${p.end}</span>
                </div>`;
              }
              return html`<div class="item-card">
                <div class="item-card-head">
                  <div>
                    <div class="item-card-title">Jam ke-${p.jamKe}</div>
                    <div class="muted">${p.start}–${p.end}</div>
                  </div>
                  ${!entry ? html`<span class="badge warning">Kosong</span>` : ""}
                </div>
                ${entry
                  ? html`<div class="lesson">
                      <strong>${name(db.subjects, entry.subjectId)}</strong>
                      <div>${name(db.classes, entry.classId)}</div>
                      ${lessonActions(entry)}
                    </div>`
                  : html`<button
                      class="free"
                      data-add="${p.id}"
                      data-day="${activeDay}"
                    >
                      + Isi Jadwal
                    </button>`}
              </div>`;
            })
          : html`<p class="empty">Tidak ada jam pelajaran pada hari ini.</p>`}
      </div>
    </div>
  `;

  icons();
}

function form({ entry, periodId, day }) {
  const db = readDB();
  const shown = input.value || today();
  const from = entry
    ? entry.validFrom > today()
      ? entry.validFrom
      : today()
    : shown;
  const period = db.periods.find((p) => p.id === periodId);
  openModal({
    title: `${entry ? "Ubah" : "Tambah"} Jadwal · ${DAYS[day - 1]}, Jam ke-${period.jamKe}`,
    body: html`<div class="form-grid">
      <label
        >Kelas<select name="classId">
          ${options(
            db.classes.filter((c) => !c.archived),
            entry?.classId,
          )}
        </select></label
      >
      <label
        >Mata pelajaran<select name="subjectId">
          ${options(
            db.subjects.filter((s) => !s.archived),
            entry?.subjectId,
          )}
        </select></label
      >
      <label class="full"
        >Berlaku mulai<input type="date" name="validFrom" value="${from}"
      /></label>
      <p class="field-hint full">
        ${entry
          ? `Jadwal sebelum tanggal ini tetap tersimpan. Versi saat ini berlaku sejak ${formatDate(entry.validFrom)}.`
          : "Mundurkan tanggal jika ingin mengisi jurnal untuk hari yang sudah lewat."}
      </p>
    </div>`,
    onSubmit: (data) => {
      saveSchedule({ ...Object.fromEntries(data), periodId, day }, entry?.id);
      render();
      toast("Jadwal disimpan.");
    },
  });
}

async function handleScheduleClick(event) {
  const button = event.target.closest("button");
  if (!button) return;
  const { add, day, edit, end, selectDay } = button.dataset;
  if (selectDay) {
    activeDay = Number(selectDay);
    render();
    return;
  }
  const find = (id) => readDB().schedules.find((s) => s.id === id);
  if (add) form({ periodId: add, day: Number(day) });
  if (edit) {
    const entry = find(edit);
    form({ entry, periodId: entry.periodId, day: entry.day });
  }
  if (
    end &&
    (await confirmDialog(
      "Hentikan jadwal ini mulai hari ini? Riwayat dan jurnal lama tetap tersimpan.",
    ))
  ) {
    endSchedule(end);
    render();
    toast("Jadwal dihentikan.");
  }
}

$("#grid").addEventListener("click", handleScheduleClick);
$("#mobile-schedule").addEventListener("click", handleScheduleClick);
input.onchange = render;
render();
