import { html } from "../core/utils.js";

const icons = () => window.lucide?.createIcons();

export function toast(message, type = "success") {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.setAttribute("role", "status");
  el.textContent = message;
  document.body.append(el);
  setTimeout(() => el.remove(), 3500);
}

export const options = (items, selected, placeholder = "Pilih…") =>
  html`<option value="">${placeholder}</option>
    ${items.map(
      (x) =>
        html`<option value="${x.id}" ${x.id === selected ? "selected" : ""}>
          ${x.name}
        </option>`,
    )}`;

export function openModal({
  title,
  body,
  submitText = "Simpan",
  cancelText = "Batal",
  danger = false,
  onSubmit,
}) {
  const dialog = document.createElement("dialog");
  dialog.className = "modal";
  dialog.innerHTML = html`<form novalidate>
    <header>
      <h3>${title}</h3>
      <button type="button" class="btn btn-sm" data-close aria-label="Tutup">
        <i data-lucide="x"></i> Tutup
      </button>
    </header>
    <div class="modal-body">
      ${body}
      <p class="form-error" hidden></p>
    </div>
    <footer>
      <button type="button" class="btn" data-close>${cancelText}</button>
      ${onSubmit
        ? html`<button class="btn ${danger ? "btn-danger" : "btn-primary"}">
            ${submitText}
          </button>`
        : ""}
    </footer>
  </form>`;
  dialog.querySelectorAll("[data-close]").forEach((b) => {
    b.onclick = () => dialog.close();
  });
  const form = dialog.querySelector("form");
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!onSubmit) {
      dialog.close();
      return;
    }
    try {
      onSubmit(new FormData(form));
      dialog.close();
    } catch (error) {
      const box = dialog.querySelector(".form-error");
      box.textContent = error.message;
      box.hidden = false;
      box.scrollIntoView({ block: "nearest" });
    }
  };
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  icons();
  return dialog;
}

export function confirmDialog(message, submitText = "Hapus") {
  return new Promise((resolve) => {
    let ok = false;
    const dialog = openModal({
      title: "Konfirmasi",
      body: html`<p>${message}</p>`,
      submitText,
      danger: true,
      onSubmit: () => {
        ok = true;
      },
    });
    dialog.addEventListener("close", () => resolve(ok));
  });
}
