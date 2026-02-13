const STORAGE_KEY = "sos-theme";

export function initTheme(doc = document) {
  const savedTheme = localStorage.getItem(STORAGE_KEY) || "dark";
  doc.documentElement.setAttribute("data-theme", savedTheme);
}

export function toggleTheme(doc = document) {
  const currentTheme = doc.documentElement.getAttribute("data-theme");
  const nextTheme = currentTheme === "dark" ? "light" : "dark";
  doc.documentElement.setAttribute("data-theme", nextTheme);
  localStorage.setItem(STORAGE_KEY, nextTheme);
}

export function bindThemeToggle(toggleEl, doc = document) {
  if (!toggleEl) return;
  toggleEl.addEventListener("click", () => toggleTheme(doc));
}
