import { PDF_VERSION } from "./pdf-manifest.mjs";

const surfaces = [...document.querySelectorAll(".pdf-surface")];
const status = document.querySelector("#search-status");
const search = document.querySelector("#document-search");
const input = document.querySelector("#search-term");
const states = new Map(surfaces.map(surface => [surface, { visible: false, width: 0, version: 0 }]));
let modulePromise;
let pdfjs;
let pdfWorker;
let query = "";
let matches = [];
let matchIndex = 0;
const base = new URL("./vendor/pdfjs/", import.meta.url);

function getPdfModule() {
  if (!modulePromise) {
    modulePromise = (async () => {
      pdfjs = await import(new URL("pdf.min.mjs", base).href);
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdf.worker.min.mjs", base).href;
      pdfWorker = new pdfjs.PDFWorker();
      await pdfWorker.promise;
      return pdfjs;
    })();
  }
  return modulePromise;
}
function normalize(text) {
  return text.normalize("NFKC").replace(/ي/g, "ی").replace(/ك/g, "ک")
    .replace(/[\u064B-\u065F\u200C-\u200F]/g, "")
    .replace(/[۰-۹]/g, c => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)))
    .replace(/[٠-٩]/g, c => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)))
    .replace(/\s+/g, " ").trim().toLowerCase();
}
function highlight(surface) {
  surface.querySelectorAll(".textLayer span").forEach(span => {
    span.classList.toggle("pdf-match", Boolean(query && normalize(span.textContent).includes(query)));
  });
}
function clearSurface(surface, state) {
  state.version++;
  state.task?.cancel();
  state.layer?.cancel();
  state.loading?.destroy().catch(() => {});
  state.task = state.layer = state.loading = null;
  surface.querySelector(".pdf-live")?.remove();
  surface.classList.remove("is-rendered");
  state.width = 0;
}
async function render(surface) {
  const state = states.get(surface);
  const width = Math.round(surface.clientWidth);
  if (!state.visible || !width || state.width === width) return;
  clearSurface(surface, state);
  const version = state.version;
  state.width = width;
  try {
    const library = await getPdfModule();
    if (version !== state.version || !state.visible) return;
    const number = String(surface.dataset.page).padStart(2, "0");
    const url = new URL("./pdf-pages/page-" + number + ".pdf", import.meta.url);
    url.searchParams.set("v", PDF_VERSION);
    state.loading = library.getDocument({
      url: url.href,
      worker: pdfWorker,
      disableRange: true,
      disableWorkerRendering: true,
      cMapUrl: new URL("cmaps/", base).href,
      cMapPacked: true,
      standardFontDataUrl: new URL("standard_fonts/", base).href,
      wasmUrl: new URL("wasm/", base).href,
      iccUrl: new URL("iccs/", base).href
    });
    const pdf = await state.loading.promise;
    const page = await pdf.getPage(1);
    if (version !== state.version || !state.visible) return;
    const natural = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: width / natural.width });
    const ratio = Math.min(window.devicePixelRatio || 1, 2, 2600 / width);
    const live = document.createElement("div");
    live.className = "pdf-live";
    live.dir = "ltr";
    live.style.visibility = "hidden";
    live.style.setProperty("--total-scale-factor", String(viewport.scale));
    live.style.setProperty("--scale-factor", String(viewport.scale));
    live.style.setProperty("--scale-round-x", "1px");
    live.style.setProperty("--scale-round-y", "1px");
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width * ratio);
    canvas.height = Math.ceil(viewport.height * ratio);
    canvas.setAttribute("aria-hidden", "true");
    const textLayer = document.createElement("div");
    textLayer.className = "textLayer";
    live.append(canvas, textLayer);
    surface.append(live);
    state.task = page.render({
      canvas, viewport,
      transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0]
    });
    await state.task.promise;
    if (version !== state.version) return;
    const content = await page.getTextContent();
    if (version !== state.version) return;
    state.layer = new pdfjs.TextLayer({ textContentSource: content, container: textLayer, viewport });
    await state.layer.render();
    if (version !== state.version) return;
    live.style.visibility = "";
    surface.classList.add("is-rendered");
    highlight(surface);
  } catch (error) {
    if (version !== state.version) return;
    clearSurface(surface, state);
    console.warn("PDF page rendering unavailable; showing the original page image.", error);
  }
}
const visibility = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const state = states.get(entry.target);
    state.visible = entry.isIntersecting;
    if (state.visible) render(entry.target);
    else clearSurface(entry.target, state);
  }
}, { rootMargin: "150px 0px" });
const resizing = new ResizeObserver(entries => {
  for (const entry of entries) if (states.get(entry.target).visible) render(entry.target);
});
surfaces.forEach(surface => { visibility.observe(surface); resizing.observe(surface); });

function goToMatch() {
  if (!matches.length) return;
  const number = matches[matchIndex];
  document.querySelector("#pdf-page-" + number)?.scrollIntoView({ behavior: "smooth" });
  status.replaceChildren();
  const label = document.createElement("span");
  label.textContent = "صفحه " + new Intl.NumberFormat("fa").format(number) +
    " · نتیجه " + new Intl.NumberFormat("fa").format(matchIndex + 1) +
    " از " + new Intl.NumberFormat("fa").format(matches.length);
  status.append(label);
  if (matches.length > 1) {
    const button = document.createElement("button");
    button.className = "plain-button";
    button.textContent = "نتیجه بعد ←";
    button.addEventListener("click", () => { matchIndex = (matchIndex + 1) % matches.length; goToMatch(); });
    status.append(button);
  }
}
let indexPromise;
function getSearchIndex() {
  if (!indexPromise) {
    indexPromise = fetch(new URL("./search-index.json", import.meta.url))
      .then(response => { if (!response.ok) throw new Error("Index unavailable"); return response.json(); })
      .catch(() => window.proposalPages || []);
  }
  return indexPromise;
}
search.addEventListener("submit", async event => {
  event.preventDefault();
  query = normalize(input.value);
  matches = [];
  matchIndex = 0;
  surfaces.forEach(highlight);
  if (!query) { status.replaceChildren(); return; }
  status.textContent = "در حال جستجو…";
  try {
    const currentQuery = query;
    const index = await getSearchIndex();
    if (query !== currentQuery) return;
    for (let number = 1; number <= surfaces.length; number++) {
      const original = window.proposalPages?.[number - 1] || "";
      if (normalize(index[number - 1] || "").includes(query) || normalize(original).includes(query)) matches.push(number);
    }
    if (matches.length) goToMatch();
    else status.textContent = "نتیجه‌ای پیدا نشد.";
    surfaces.forEach(highlight);
  } catch {
    status.textContent = "جستجوی PDF در دسترس نیست. می‌توانید فایل اصلی را باز کنید.";
  }
});
