import { PDF_VERSION } from "./pdf-manifest.mjs";

const surfaces = [...document.querySelectorAll(".pdf-surface")];
const status = document.querySelector("#search-status");
const search = document.querySelector("#document-search");
const input = document.querySelector("#search-term");
let layersPromise;
let indexPromise;
let query = "";
let matches = [];
let matchIndex = 0;

function normalize(text) {
  return text.normalize("NFKC").replace(/ي/g, "ی").replace(/ك/g, "ک")
    .replace(/[\u064B-\u065F\u200C-\u200F]/g, "")
    .replace(/[۰-۹]/g, c => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)))
    .replace(/[٠-٩]/g, c => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)))
    .replace(/\s+/g, " ").trim().toLowerCase();
}
function getJson(path) {
  const url = new URL(path, import.meta.url);
  url.searchParams.set("v", PDF_VERSION);
  return fetch(url).then(response => {
    if (!response.ok) throw new Error("Resource unavailable");
    return response.json();
  });
}
function highlight(surface) {
  surface.querySelectorAll(".textLayer span").forEach(span => {
    span.classList.toggle("pdf-match", Boolean(query && normalize(span.textContent).includes(query)));
  });
}
function resizeLayer(surface) {
  const live = surface.querySelector(".pdf-live");
  if (live) live.style.setProperty("--total-scale-factor", String(surface.clientWidth / 1920));
}
async function addTextLayer(surface) {
  if (surface.classList.contains("is-rendered")) return;
  try {
    layersPromise ||= getJson("./document/text-layers.json");
    const layers = await layersPromise;
    if (surface.classList.contains("is-rendered")) return;
    const live = document.createElement("div");
    live.className = "pdf-live";
    live.dir = "ltr";
    live.style.setProperty("--scale-round-x", "1px");
    live.style.setProperty("--scale-round-y", "1px");
    const textLayer = document.createElement("div");
    textLayer.className = "textLayer";
    for (const item of layers[Number(surface.dataset.page) - 1] || []) {
      const span = document.createElement("span");
      span.textContent = item.text;
      span.dir = item.dir || "ltr";
      span.style.cssText = item.style;
      textLayer.append(span);
    }
    live.append(textLayer);
    surface.append(live);
    resizeLayer(surface);
    surface.classList.add("is-rendered");
    highlight(surface);
  } catch {
    layersPromise = undefined;
    // The full-resolution page image remains visible if text data is unavailable.
  }
}
const visibility = new IntersectionObserver(entries => {
  for (const entry of entries) if (entry.isIntersecting) addTextLayer(entry.target);
}, { rootMargin: "500px 0px" });
const resizing = new ResizeObserver(entries => {
  for (const entry of entries) resizeLayer(entry.target);
});
surfaces.forEach(surface => { visibility.observe(surface); resizing.observe(surface); });

function goToMatch() {
  if (!matches.length) return;
  const number = matches[matchIndex];
  document.querySelector("#pdf-page-" + number)?.scrollIntoView({ behavior: "instant" });
  status.replaceChildren();
  const format = new Intl.NumberFormat("fa");
  const label = document.createElement("span");
  label.textContent = "صفحه " + format.format(number) + " · نتیجه " +
    format.format(matchIndex + 1) + " از " + format.format(matches.length);
  status.append(label);
  if (matches.length > 1) {
    const button = document.createElement("button");
    button.className = "plain-button";
    button.textContent = "نتیجه بعد ←";
    button.addEventListener("click", () => { matchIndex = (matchIndex + 1) % matches.length; goToMatch(); });
    status.append(button);
  }
}
search.addEventListener("submit", async event => {
  event.preventDefault();
  query = normalize(input.value);
  matches = [];
  matchIndex = 0;
  surfaces.forEach(highlight);
  if (!query) { status.replaceChildren(); return; }
  status.textContent = "در حال جستجو…";
  const currentQuery = query;
  try {
    indexPromise ||= getJson("./search-index.json").catch(() => window.proposalPages || []);
    const index = await indexPromise;
    if (query !== currentQuery) return;
    for (let number = 1; number <= surfaces.length; number++) {
      const original = window.proposalPages?.[number - 1] || "";
      if (normalize(index[number - 1] || "").includes(query) || normalize(original).includes(query)) matches.push(number);
    }
    if (matches.length) goToMatch();
    else status.textContent = "نتیجه‌ای پیدا نشد.";
    surfaces.forEach(highlight);
  } catch {
    status.textContent = "جستجو در دسترس نیست. می‌توانید فایل اصلی را باز کنید.";
  }
});

// The vector PDF renderer is only downloaded for an explicit zoom action.
let zoomLibrary;
let zoomJob;
let zoomVersion = 0;
window.cancelAxonPdfZoom = () => {
  zoomVersion++;
  zoomJob?.task?.cancel();
  zoomJob?.loading?.destroy().catch(() => {});
  zoomJob = undefined;
};
window.renderAxonPdfZoom = async (number, container) => {
  window.cancelAxonPdfZoom();
  const version = zoomVersion;
  const job = {};
  zoomJob = job;
  try {
    zoomLibrary ||= import(new URL("./vendor/pdfjs/pdf.min.mjs", import.meta.url).href);
    const pdfjs = await zoomLibrary;
    if (version !== zoomVersion) return;
    const base = new URL("./vendor/pdfjs/", import.meta.url);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdf.worker.min.mjs", base).href;
    const url = new URL("./pdf-pages/page-" + String(number).padStart(2, "0") + ".pdf", import.meta.url);
    url.searchParams.set("v", PDF_VERSION);
    job.loading = pdfjs.getDocument({
      url: url.href, disableRange: true, disableWorkerRendering: true,
      cMapUrl: new URL("cmaps/", base).href, cMapPacked: true,
      standardFontDataUrl: new URL("standard_fonts/", base).href,
      wasmUrl: new URL("wasm/", base).href, iccUrl: new URL("iccs/", base).href
    });
    const pdf = await job.loading.promise;
    const page = await pdf.getPage(1);
    if (version !== zoomVersion) return;
    const natural = page.getViewport({ scale: 1 });
    const width = Math.min(5200, Math.ceil(container.clientWidth * 2 * Math.min(devicePixelRatio || 1, 3)));
    const viewport = page.getViewport({ scale: width / natural.width });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "نمای بزرگ‌شده صفحه PDF");
    job.task = page.render({ canvas, viewport });
    await job.task.promise;
    if (version === zoomVersion) container.replaceChildren(canvas);
  } catch {
    // Keep the lossless high-resolution image if vector zoom is unavailable.
  } finally {
    if (version === zoomVersion && job.loading) {
      await job.loading.destroy().catch(() => {});
      zoomJob = undefined;
    }
  }
};
