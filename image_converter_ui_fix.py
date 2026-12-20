from pathlib import Path

p = Path("frontend/src/ImageConverter.tsx")
s = p.read_text(encoding="utf-8")

s = s.replace(
    '<section className="recent-section" style={{ maxWidth: 1000 }}>',
    '<section className="recent-section image-converter-page">'
)
s = s.replace(
    '<div style={{\n        marginTop: 24,\n        padding: 24,\n        border: "1px solid var(--border, #e5e7eb)",\n        borderRadius: 14,\n        background: "var(--card, #fff)"\n      }}>',
    '<div className="image-converter-card">'
)
s = s.replace(
    '<div style={{\n          display: "flex",\n          gap: 16,\n          flexWrap: "wrap",\n          marginTop: 22\n        }}>',
    '<div className="image-converter-options">'
)
s = s.replace('<label>\n            Output format', '<label className="image-converter-field">\n            Output format')
s = s.replace('<label>\n            Quality:', '<label className="image-converter-field image-quality-field">\n            Quality:')
s = s.replace('<label>\n            Width (optional)', '<label className="image-converter-field">\n            Width (optional)')
s = s.replace('<label>\n            Height (optional)', '<label className="image-converter-field">\n            Height (optional)')
s = s.replace(
    'className="primary-button"\n          disabled={busy || files.length === 0}',
    'className="primary-button image-converter-action"\n          disabled={busy || files.length === 0}'
)
s = s.replace(
    'className="secondary-button"\n          disabled={busy || files.length === 0}',
    'className="secondary-button image-converter-action image-pdf-action"\n          disabled={busy || files.length === 0}'
)

p.write_text(s, encoding="utf-8")
print("ImageConverter component classes updated.")
