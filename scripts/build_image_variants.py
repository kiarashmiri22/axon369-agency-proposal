"""Build responsive WebP variants and tiny studio previews from the source PDF.

Requires PyMuPDF and Pillow. Existing full-size images remain available.
"""
import base64
import io
import json
from pathlib import Path

import pymupdf
from PIL import Image

root = Path(__file__).resolve().parents[1]
output = root / "assets" / "responsive"
output.mkdir(exist_ok=True)
studios = ["08-2", "09-1", "10-1", "11-1", "12-1", "13-1", "14-1"]
others = ["03-2"]
manifest = {}

with pymupdf.open(root / "axon-proposal.pdf") as pdf:
    for key in studios + others:
        page_number, image_number = map(int, key.split("-"))
        entry = pdf[page_number - 1].get_images()[image_number - 1]
        original = Image.open(io.BytesIO(pdf.extract_image(entry[0])["image"])).convert("RGB")
        full = Image.open(root / "assets" / f"photo-{key}.webp")
        full_width, full_height = full.size
        variants = []
        for width in (480, 800, 1200):
            if width >= full_width:
                continue
            height = round(original.height * width / original.width)
            resized = original.resize((width, height), Image.Resampling.LANCZOS)
            path = output / f"photo-{key}-{width}.webp"
            encoded = io.BytesIO()
            resized.save(encoded, "WEBP", quality=92, method=6)
            if len(encoded.getvalue()) >= (root / "assets" / f"photo-{key}.webp").stat().st_size * 0.85:
                path.unlink(missing_ok=True)
                continue
            path.write_bytes(encoded.getvalue())
            variants.append({"width": width, "src": f"assets/responsive/{path.name}"})
        variants.append({"width": full_width, "src": f"assets/photo-{key}.webp"})
        if key in studios:
            preview = original.copy()
            preview.thumbnail((64, 64), Image.Resampling.LANCZOS)
            buffer = io.BytesIO()
            preview.save(buffer, "WEBP", quality=65, method=6)
            manifest[key] = {
                "width": full_width, "height": full_height, "variants": variants,
                "preview": "data:image/webp;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")
            }
        print(key, [(item["width"], (root / item["src"]).stat().st_size) for item in variants])

(root / "studio-images.js").write_text(
    "window.studioImages = " + json.dumps(manifest, separators=(",", ":")) + ";\n",
    encoding="utf-8"
)
