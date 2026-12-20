from pathlib import Path

css = Path("frontend/src/App.css")
source = css.read_text(encoding="utf-8")

marker = "/* MOBILE TOOLBAR FINAL OPTIMIZATION */"

if marker in source:
    print("Toolbar optimization already exists.")
else:
    source += """

/* MOBILE TOOLBAR FINAL OPTIMIZATION */
@media (max-width: 600px) {
  .editor-toolbar {
    min-height: 54px;
    height: 54px;
    flex: 0 0 54px;
    overflow-x: auto;
    overflow-y: hidden;
    justify-content: flex-start;
    gap: 8px;
    padding: 0 8px;
    scrollbar-width: none;
  }

  .editor-toolbar::-webkit-scrollbar {
    display: none;
  }

  .editor-toolbar > .tool-group {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .editor-toolbar .tool-button,
  .editor-toolbar .tool-button.compact {
    width: 44px;
    height: 44px;
    min-width: 44px;
    flex: 0 0 44px;
    justify-content: center;
    padding: 0;
  }

  .editor-toolbar .history-group {
    margin-left: auto;
    padding-left: 8px;
    border-left: 1px solid var(--sa-border);
  }

  .editor-toolbar .tool-button.selected {
    background: var(--sa-accent-soft);
    color: var(--sa-accent);
    border-color: var(--sa-accent);
  }
}
/* END MOBILE TOOLBAR FINAL OPTIMIZATION */
"""
    css.write_text(source, encoding="utf-8")
    print("Mobile toolbar optimization applied.")

