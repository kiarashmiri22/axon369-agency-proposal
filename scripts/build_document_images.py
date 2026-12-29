"""Render responsive, lossless WebP pages from the unchanged original PDF.

Requires PyMuPDF and Pillow. The generated images preserve every rendered
pixel at each target resolution. The original PDF remains available for zoom.
"""
from pathlib import Path
import io

import pymupdf
from PIL import Image

root = Path(__file__).resolve().parents[1]
output = root / "document" / "optimized"
output.mkdir(parents=True, exist_ok=True)

with pymupdf.open(root / "axon-proposal.pdf") as pdf:
    for index, page in enumerate(pdf):
        for width in (960, 1600, 2560):
            scale = width / page.rect.width
            pixmap = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
            image = Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples)
            encoded = io.BytesIO()
            image.save(encoded, "WEBP", lossless=True, method=4)
            encoded.seek(0)
            with Image.open(encoded) as check:
                if check.convert("RGB").tobytes() != image.tobytes():
                    raise ValueError(f"Lossless verification failed: {index + 1}, {width}")
            path = output / f"page-{index + 1:02}-{width}.webp"
            path.write_bytes(encoded.getvalue())
        print(f"Page {index + 1}: verified")
