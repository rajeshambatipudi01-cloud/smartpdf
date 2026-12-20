from pathlib import Path
import re
import shutil

file = Path("frontend/src/App.tsx")
source = file.read_text(encoding="utf-8")

backup = file.with_suffix(".tsx.backup")
shutil.copy2(file, backup)

# 1. Add canvas scroll reference
old = "const canvasRef = useRef<HTMLCanvasElement>(null);"
new = """const canvasRef = useRef<HTMLCanvasElement>(null);
const canvasScrollRef = useRef<HTMLDivElement>(null);"""

if "const canvasScrollRef" not in source:
    if old not in source:
        raise SystemExit("ERROR: canvasRef declaration not found.")
    source = source.replace(old, new, 1)

# 2. Attach reference to canvas scroll container
old = '<div className="canvas-scroll">'
new = '<div className="canvas-scroll" ref={canvasScrollRef}>'

if 'className="canvas-scroll" ref={canvasScrollRef}' not in source:
    if old not in source:
        raise SystemExit("ERROR: canvas-scroll element not found.")
    source = source.replace(old, new, 1)

# 3. Replace only main PDF render scale (not thumbnail scale)
old = "const viewport = pdfPage.getViewport({ scale: zoom });"
new = """const baseViewport = pdfPage.getViewport({ scale: 1 });
const availableWidth =
  canvasScrollRef.current?.clientWidth
    ? canvasScrollRef.current.clientWidth - 16
    : 0;

const isMobile = window.matchMedia("(max-width: 600px)").matches;

const effectiveZoom =
  isMobile && availableWidth > 0
    ? Math.min(zoom, availableWidth / baseViewport.width)
    : zoom;

const viewport = pdfPage.getViewport({ scale: effectiveZoom });"""

if source.count(old) != 1:
    raise SystemExit(
        f"ERROR: Expected one main render scale, found {source.count(old)}."
    )

source = source.replace(old, new, 1)

file.write_text(source, encoding="utf-8")

print("SUCCESS: Mobile PDF auto-fit code applied.")
print(f"Backup created: {backup}")
