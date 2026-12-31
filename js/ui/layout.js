import { html } from "../core/utils.js";
import { toast } from "./modal.js";

const MENU = [
  ["index.html", "layout-dashboard", "Dashboard", "Beranda"],
  ["jadwal.html", "calendar-days", "Jadwal Mingguan", "Jadwal"],
  ["jurnal.html", "notebook-pen", "Jurnal Mengajar", "Jurnal"],
  ["rekap.html", "file-spreadsheet", "Rekap Bulanan", "Rekap"],
  ["pengaturan.html", "settings", "Pengaturan", "Atur"],
];

export const $ = (selector) => document.querySelector(selector);
export const icons = () => window.lucide?.createIcons();

export function initLayout(current) {
  const sidebar = $("#sidebar");
  sidebar.innerHTML = html`<div class="brand">
      <i data-lucide="book-open"></i> Jurnal Guru SD
    </div>
    <nav aria-label="Navigasi utama">
      ${MENU.map(
        ([href, icon, label]) =>
          html`<a
            href="${href}"
            class="${href === current ? "active" : ""}"
            ${href === current ? 'aria-current="page"' : ""}
            ><i data-lucide="${icon}"></i><span>${label}</span></a
          >`,
      )}
    </nav>`;

  const topbar = document.createElement("header");
  topbar.className = "mobile-topbar";
  topbar.innerHTML = html`<div class="brand">
    <i data-lucide="book-open"></i> Jurnal Guru SD
  </div>`;
  document.body.prepend(topbar);

  const bottomNav = document.createElement("nav");
  bottomNav.className = "bottom-nav";
  bottomNav.setAttribute("aria-label", "Navigasi cepat");
  bottomNav.innerHTML = html`${MENU.map(
    ([href, icon, label, shortLabel]) =>
      html`<a
        href="${href}"
        class="${href === current ? "active" : ""}"
        aria-label="${label}"
        ${href === current ? 'aria-current="page"' : ""}
        ><i data-lucide="${icon}"></i><span>${shortLabel}</span></a
      >`,
  )}`;
  document.body.append(bottomNav);

  window.addEventListener("error", (e) =>
    toast(e.error?.message ?? e.message, "error"),
  );
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
  icons();
}
