import { html, today, formatDate, formatMonth } from "../core/utils.js";
import { listJournals, totals } from "../services/journal.js";
import { exportMonth } from "../services/excel.js";
import { initLayout, $ } from "../ui/layout.js";
import { toast } from "../ui/modal.js";

initLayout("rekap.html");
const input = $("#bulan");
input.value = today().slice(0, 7);

function render() {
  const month = input.value || today().slice(0, 7);
  const list = listJournals({ month });
  const sum = totals(list);
  $("#period").textContent = formatMonth(month);
  $("#stats").innerHTML = html`${[
    ["Total jurnal", sum.count],
    ["Total JP", sum.jp],
    ["Hari mengajar", sum.days],
    ["Total durasi", sum.duration],
  ].map(
    ([label, value]) =>
      html`<div class="card">
        <span class="muted">${label}</span><strong>${value}</strong>
      </div>`,
  )}`;

  const groups = Map.groupBy
    ? Map.groupBy(list, (j) => `${j.classId}|${j.subjectId}`)
    : list.reduce((map, j) => {
        const key = `${j.classId}|${j.subjectId}`;
        return map.set(key, [...(map.get(key) ?? []), j]);
      }, new Map());

  const empty = html`<p class="empty">Belum ada jurnal pada bulan ini.</p>`;
  $("#summary").innerHTML = !list.length
    ? empty
    : html`<div class="item-list">
        ${[...groups.values()].map(
          (g) => html`<div class="item-card">
            <div class="item-card-head">
              <div>
                <div class="item-card-title">${g[0].className}</div>
                <div class="muted">${g[0].subjectName}</div>
              </div>
              <div class="actions">
                <span class="badge">${g.length} jurnal</span>
                <span class="badge success">${totals(g).jp} JP</span>
              </div>
            </div>
          </div>`,
        )}
      </div>`;

  $("#detail").innerHTML = !list.length
    ? empty
    : html`<div class="item-list">
        ${list.map(
          (j) => html`<div class="item-card">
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
          </div>`,
        )}
      </div>`;
}

input.onchange = render;
$("#export").onclick = () => {
  try {
    exportMonth(input.value || today().slice(0, 7));
    toast("File Excel berhasil dibuat.");
  } catch (error) {
    toast(error.message, "error");
  }
};
render();
