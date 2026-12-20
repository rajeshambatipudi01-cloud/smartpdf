from pathlib import Path

css = Path("frontend/src/App.css")
source = css.read_text(encoding="utf-8")

marker = "/* MOBILE HEADER EXPORT PRIORITY */"

if marker in source:
    print("Header fix already exists.")
else:
    source += """

/* MOBILE HEADER EXPORT PRIORITY */
@media (max-width: 600px) {
  .workspace-actions {
    display: flex;
    flex-wrap: nowrap;
    overflow-x: auto;
    overflow-y: hidden;
    justify-content: flex-start;
    gap: 7px;
    padding: 5px 0 8px;
    scrollbar-width: thin;
  }

  .workspace-actions .primary-button {
    order: -1;
    position: sticky;
    left: 0;
    z-index: 2;
    flex: 0 0 auto;
    min-width: 112px;
    justify-content: center;
    background: #315de8;
    color: #fff;
  }

  .workspace-actions .secondary-button {
    flex: 0 0 auto;
    white-space: nowrap;
  }
}
/* END MOBILE HEADER EXPORT PRIORITY */
"""
    css.write_text(source, encoding="utf-8")
    print("Mobile header fix applied.")

