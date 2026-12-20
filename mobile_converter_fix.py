from pathlib import Path

css = Path("frontend/src/App.css")

fix = r"""

/* MOBILE AND TABLET CONVERTER CONTROLS */
@media (max-width: 850px) {
  .converter-page .converter-header {
    gap: 12px;
    align-items: flex-start;
  }

  .converter-page .converter-main {
    width: 100%;
    max-width: 100%;
    padding: 16px;
  }

  .converter-page .converter-work-area {
    width: 100%;
    min-width: 0;
  }

  .converter-page .converter-option {
    width: 100%;
    min-width: 0;
  }

  .converter-page .converter-option select,
  .converter-page .converter-option input {
    width: 100%;
    max-width: 100%;
  }

  .converter-page .converter-run,
  .converter-page .converter-download-all {
    max-width: 100%;
    white-space: normal;
  }
}

@media (max-width: 600px) {
  .converter-page .converter-header {
    flex-direction: column;
    align-items: stretch;
  }

  .converter-page .converter-heading {
    order: 0;
    width: 100%;
  }

  .converter-page .converter-main {
    padding: 12px;
  }

  .converter-page .converter-work-area {
    padding: 15px;
  }

  .converter-page .converter-option {
    margin-top: 13px;
  }

  .converter-page .converter-run,
  .converter-page .converter-download-all {
    width: 100%;
    margin-top: 14px;
  }
}
/* END MOBILE CONVERTER CONTROLS */
"""

with css.open("a", encoding="utf-8") as f:
    f.write(fix)

print("Mobile converter CSS added.")
