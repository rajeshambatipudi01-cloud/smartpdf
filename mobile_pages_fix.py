from pathlib import Path

css = Path("frontend/src/App.css")
source = css.read_text(encoding="utf-8")

marker = "/* MOBILE PAGES PANEL COMPACT */"

if marker not in source:
    source += """

/* MOBILE PAGES PANEL COMPACT */
@media (max-width: 600px) {
  .page-thumbnails-panel.canva-sidebar {
    max-height: 105px;
  }

  .canva-sidebar-tabs {
    min-height: 43px;
    padding: 3px 7px;
  }

  .canva-sidebar-tab {
    min-height: 36px;
    padding: 6px 11px;
    font-size: 10px;
  }

  .canva-sidebar-content {
    padding: 5px 8px;
  }

  .thumbnail-panel-heading {
    margin: 0 0 4px;
  }

  .canva-sidebar .thumbnail-list {
    gap: 6px;
    padding: 2px 0 4px;
  }

  .page-thumbnail-wrap {
    flex-basis: 68px;
    min-width: 68px;
    padding: 3px;
  }

  .thumbnail-preview {
    min-height: 48px;
    padding: 3px;
  }

  .thumbnail-preview img {
    max-height: 55px;
  }
}
/* END MOBILE PAGES PANEL COMPACT */
"""
    css.write_text(source, encoding="utf-8")
    print("Mobile Pages panel compact layout applied.")
else:
    print("Mobile Pages panel fix already exists.")
