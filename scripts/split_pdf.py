"""Build lossless, on-demand PDF pages from the original proposal.

Requires PyMuPDF. The original PDF is never modified.
"""
from hashlib import sha256
from pathlib import Path
import pymupdf

root = Path(__file__).resolve().parents[1]
source_path = root / "axon-proposal.pdf"
destination = root / "pdf-pages"
destination.mkdir(exist_ok=True)

with pymupdf.open(source_path) as source:
    for index in range(len(source)):
        target = destination / f"page-{index + 1:02}.pdf"
        with pymupdf.open() as single:
            single.insert_pdf(source, from_page=index, to_page=index)
            single.save(target, garbage=4, deflate=True, deflate_images=True,
                        deflate_fonts=True, use_objstms=1)
        with pymupdf.open(target) as single:
            original = source[index].get_pixmap(matrix=pymupdf.Matrix(1, 1), alpha=False)
            result = single[0].get_pixmap(matrix=pymupdf.Matrix(1, 1), alpha=False)
            if (original.width, original.height) != (result.width, result.height) or \
                    sha256(original.samples).digest() != sha256(result.samples).digest():
                raise ValueError(f"Rendered page differs: {index + 1}")
            if source[index].get_text() != single[0].get_text():
                raise ValueError(f"Text differs: {index + 1}")
        print(f"Page {index + 1}: {target.stat().st_size:,} bytes, render verified")

version = sha256(source_path.read_bytes()).hexdigest()[:16]
(root / "pdf-manifest.mjs").write_text(
    f'export const PDF_VERSION = "{version}";\n', encoding="utf-8"
)
(root / "pdf-manifest.js").write_text(
    f'window.AXON_DOCUMENT_VERSION = "{version}";\n', encoding="utf-8"
)
