from pathlib import Path

css = Path("frontend/src/App.css")

polish = r"""

/* STATEMENTAI — MOBILE CONVERTER PREMIUM POLISH */
@media (max-width: 600px) {
  .converter-page {
    border-radius: 12px;
  }

  .converter-page .converter-header {
    padding: 14px;
    gap: 12px;
  }

  .converter-page .converter-heading {
    gap: 10px;
  }

  .converter-page .converter-logo {
    width: 40px;
    height: 40px;
    flex: 0 0 40px;
  }

  .converter-page .converter-heading h1 {
    font-size: 18px;
    line-height: 1.3;
  }

  .converter-page .converter-heading p {
    font-size: 12px;
    line-height: 1.45;
  }

  .converter-page .converter-main {
    padding: 14px 12px 24px;
  }

  .converter-page .converter-intro {
    margin-bottom: 17px;
  }

  .converter-page .converter-intro h2 {
    font-size: 22px;
    line-height: 1.3;
    margin: 7px 0;
  }

  .converter-page .converter-intro p {
    font-size: 13px;
    line-height: 1.5;
  }

  .converter-page .converter-grid {
    grid-template-columns: 1fr;
    gap: 12px;
    margin-bottom: 20px;
  }

  .converter-page .converter-card[class*="tone-"] {
    min-height: 116px;
    padding: 15px;
    gap: 7px;
    border-radius: 14px;
  }

  .converter-page .converter-card[class*="tone-"] .converter-card-icon {
    width: 40px;
    height: 40px;
    flex-basis: 40px;
    border-radius: 11px;
  }

  .converter-page .converter-card[class*="tone-"] strong {
    font-size: 14px;
    line-height: 1.35;
  }

  .converter-page .converter-card[class*="tone-"] > span:not(.converter-card-icon) {
    color: #526078;
    font-size: 12px;
    line-height: 1.5;
    opacity: 1;
  }

  .converter-page .converter-card-arrow {
    top: 16px;
    right: 15px;
  }

  .converter-page .converter-card[class*="tone-"]:hover {
    transform: none;
  }

  .converter-page .converter-card[class*="tone-"].active {
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--module-color) 18%, transparent);
  }

  .converter-page .converter-work-area {
    padding: 16px 13px;
    border-radius: 15px;
  }

  .converter-page .converter-work-heading h2 {
    font-size: 18px;
  }

  .converter-page .converter-work-heading p {
    font-size: 12px;
    line-height: 1.5;
  }

  .converter-page .converter-dropzone {
    min-height: 155px;
    padding: 18px 12px;
  }

  .converter-page .converter-run,
  .converter-page .converter-download-all {
    width: 100%;
    min-height: 44px;
    margin-top: 15px;
  }

  .converter-page .converter-privacy-note {
    align-items: flex-start;
    font-size: 11px;
    line-height: 1.5;
  }
}
/* END MOBILE CONVERTER POLISH */
"""

with css.open("a", encoding="utf-8") as f:
    f.write(polish)

print("Mobile converter polish applied.")
