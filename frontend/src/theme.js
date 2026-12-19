const THEMES = ["midnight", "emerald", "corporate", "modern"];

function applyStatementTheme(theme) {
  const selected = THEMES.includes(theme) ? theme : "corporate";
  document.documentElement.dataset.statementTheme = selected;
  localStorage.setItem("statementai-theme", selected);
}

const savedTheme = localStorage.getItem("statementai-theme");
applyStatementTheme(savedTheme || "corporate");

window.addEventListener("statementai:theme-change", (event) => {
  applyStatementTheme(event.detail);
});
