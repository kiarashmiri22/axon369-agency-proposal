const pageTitles = [
  "پروپوزال آژانس آکسون ۳۶۹", "ما که هستیم؟", "معرفی آکسون",
  "ما چه کار می‌کنیم؟", "فعالیت آژانس", "خانواده آکسون",
  "کارگاه‌ها", "کارگاه معماری", "کارگاه خلاقیت", "کارگاه گرافیک",
  "کارگاه عکس و فیلم", "کارگاه چاپ", "کارگاه دیجیتال", "کارگاه آموزش",
  "چرایی وجود ما", "رویکرد آکسون", "شبکه همکاری", "نمونه مشتریان"
];
const studios = [
  { title: "معماری", photo: "08-2", alt: "طرح‌ها و ابزار کار روی میز معماری", page: 7,
    description: "طراحی و اجرای فضاهای اداری و فروشگاهی با توجه به هویت برند و تجربه مخاطب." },
  { title: "خلاقیت", photo: "09-1", alt: "جلسه ایده‌پردازی گروهی", page: 8,
    description: "پرورش ایده‌های خلاق برای ارتباط با مخاطب و شکل دادن به مسیر تبلیغات برند." },
  { title: "گرافیک", photo: "10-1", alt: "طراح گرافیک در حال کار", page: 9, portrait: true,
    description: "طراحی ارتباطات بصری و عناصر گرافیکی متناسب با پیام و شخصیت برند." },
  { title: "عکس و فیلم", photo: "11-1", alt: "دوربین و عوامل فیلم‌برداری", page: 10, portrait: true,
    description: "طراحی صحنه، عکاسی و تولید فیلم برای روایت تصویری محصولات و خدمات." },
  { title: "چاپ", photo: "12-1", alt: "نمونه‌های چاپی و کالیته رنگ", page: 11,
    description: "انتخاب رسانه، متریال و شیوه مناسب برای اجرای چاپ و بسته‌بندی." },
  { title: "دیجیتال", photo: "13-1", alt: "کار با ابزارهای دیجیتال و تبلت", page: 12, portrait: true,
    description: "طراحی وب، تولید محتوا، مدیریت شبکه‌های اجتماعی و بازاریابی دیجیتال." },
  { title: "آموزش", photo: "14-1", alt: "جلسه گروهی کارگاه آموزش", page: 13,
    description: "آموزش تخصصی در حوزه‌های بازاریابی، فروش، بازرگانی و منابع انسانی." }
];

const tabList = document.querySelector(".studio-tabs");
const panel = document.querySelector("#studio-panel");
const studioStage = document.querySelector(".studio-stage");
const studioTitle = document.querySelector("#studio-title");
const studioDescription = document.querySelector("#studio-description");
const studioDetail = document.querySelector("#studio-detail");
let activeStudio = 0;
let studioRenderVersion = 0;
let nearStudios = false;
let warmingStudios = false;
const studioCache = new Map();
function studioAsset(index) {
  const studio = studios[index];
  const image = window.studioImages[studio.photo];
  const inset = studio.portrait ? 20 : 0;
  const displayWidth = Math.min(
    Math.max(1, studioStage.clientWidth - inset),
    Math.max(1, studioStage.clientHeight - inset) * image.width / image.height
  );
  const pixels = displayWidth * Math.min(window.devicePixelRatio || 1, 3);
  return image.variants.find(variant => variant.width >= pixels)?.src ||
    image.variants[image.variants.length - 1].src;
}
function loadStudioImage(index, priority = "low", source = studioAsset(index)) {
  let entry = studioCache.get(source);
  if (entry) {
    if (priority === "high") entry.image.fetchPriority = "high";
    return entry;
  }
  const image = new Image();
  image.decoding = "async";
  image.fetchPriority = priority;
  image.src = source;
  entry = { image, ready: false };
  entry.promise = image.decode().then(() => {
    entry.ready = true;
    return image;
  }).catch(error => {
    studioCache.delete(source);
    throw error;
  });
  studioCache.set(source, entry);
  return entry;
}
function displayStudioImage(image, index, preview = false) {
  image.id = "studio-image";
  image.alt = studios[index].alt;
  studioStage.classList.toggle("is-preview", preview);
  studioStage.replaceChildren(image);
}
function renderStudioImage(index, shouldLoad = true) {
  const version = ++studioRenderVersion;
  const studio = studios[index];
  const source = studioAsset(index);
  const cached = studioCache.get(source);
  if (cached?.ready) {
    displayStudioImage(cached.image, index);
    studioStage.setAttribute("aria-busy", "false");
    return;
  }
  const preview = new Image();
  preview.src = window.studioImages[studio.photo].preview;
  displayStudioImage(preview, index, true);
  studioStage.setAttribute("aria-busy", String(shouldLoad));
  if (!shouldLoad) return;
  loadStudioImage(index, "high", source).promise.then(image => {
    if (version !== studioRenderVersion || index !== activeStudio) return;
    displayStudioImage(image, index);
    studioStage.setAttribute("aria-busy", "false");
  }).catch(() => {
    if (version === studioRenderVersion) studioStage.setAttribute("aria-busy", "false");
  });
}
async function warmStudioImages() {
  if (warmingStudios || navigator.connection?.saveData ||
      /(^|-)2g$/.test(navigator.connection?.effectiveType || "")) return;
  warmingStudios = true;
  const order = [activeStudio, ...studios.map((_, i) => i).filter(i => i !== activeStudio)];
  async function worker() {
    while (nearStudios && order.length) {
      const index = order.shift();
      try { await loadStudioImage(index).promise; } catch {}
    }
  }
  await Promise.all([worker(), worker()]);
  warmingStudios = false;
}
const tabs = studios.map((studio, index) => {
  const tab = document.createElement("button");
  tab.className = "studio-tab";
  tab.id = "studio-tab-" + index;
  tab.setAttribute("role", "tab");
  tab.setAttribute("aria-controls", "studio-panel");
  const number = document.createElement("span");
  number.className = "tab-number";
  number.textContent = String(index + 1).padStart(2, "0");
  const title = document.createElement("span");
  title.textContent = studio.title;
  const arrow = document.createElement("span");
  arrow.className = "tab-arrow";
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "←";
  tab.append(number, title, arrow);
  tab.addEventListener("click", () => selectStudio(index));
  for (const event of ["pointerenter", "focus"]) {
    tab.addEventListener(event, () => { loadStudioImage(index, "high").promise.catch(() => {}); });
  }
  tabList.append(tab);
  return tab;
});
function selectStudio(index, shouldLoad = true) {
  activeStudio = (index + studios.length) % studios.length;
  const studio = studios[activeStudio];
  tabs.forEach((tab, i) => {
    tab.setAttribute("aria-selected", String(i === activeStudio));
    tab.tabIndex = i === activeStudio ? 0 : -1;
  });
  panel.setAttribute("aria-labelledby", tabs[activeStudio].id);
  studioStage.classList.toggle("portrait", Boolean(studio.portrait));
  renderStudioImage(activeStudio, shouldLoad);
  document.querySelector("#studio-index").textContent =
    "STUDIO / " + String(activeStudio + 1).padStart(2, "0");
  studioTitle.textContent = "کارگاه " + studio.title;
  studioDescription.textContent = studio.description;
}
const mobileTabs = window.matchMedia("(max-width: 680px)");
function setTabOrientation() {
  tabList.setAttribute("aria-orientation", mobileTabs.matches ? "horizontal" : "vertical");
}
mobileTabs.addEventListener("change", setTabOrientation);
setTabOrientation();
tabList.addEventListener("keydown", event => {
  let step = 0;
  if (mobileTabs.matches) {
    if (event.key === "ArrowLeft") step = 1;
    if (event.key === "ArrowRight") step = -1;
  } else {
    if (event.key === "ArrowDown") step = 1;
    if (event.key === "ArrowUp") step = -1;
  }
  if (event.key === "Home") step = -activeStudio;
  if (event.key === "End") step = studios.length - 1 - activeStudio;
  if (!step) return;
  event.preventDefault();
  selectStudio(activeStudio + step);
  tabs[activeStudio].focus();
});
selectStudio(0, false);
const studioVisibility = new IntersectionObserver(entries => {
  nearStudios = entries[0].isIntersecting;
  if (nearStudios) {
    renderStudioImage(activeStudio);
    const warm = () => { if (nearStudios) warmStudioImages(); };
    if ("requestIdleCallback" in window) requestIdleCallback(warm, { timeout: 1000 });
    else setTimeout(warm, 150);
  }
}, { rootMargin: "300px 0px" });
studioVisibility.observe(document.querySelector("#studios"));
let studioResizeTimer;
new ResizeObserver(() => {
  clearTimeout(studioResizeTimer);
  studioResizeTimer = setTimeout(() => {
    if (nearStudios) {
      renderStudioImage(activeStudio);
      warmStudioImages();
    }
  }, 150);
}).observe(studioStage);

const reader = document.querySelector("#reader");
const pageSelect = document.querySelector("#page-select");
const readerBody = document.querySelector("#reader-body");
const zoomButton = document.querySelector("#zoom-reader");
const previous = document.querySelector("#prev");
const next = document.querySelector("#next");
let page = 0;
let opener = null;
let zoomed = false;
const faNumber = new Intl.NumberFormat("fa");
function setDocumentImage(image, number, sizes) {
  const base = "document/optimized/page-" + String(number).padStart(2, "0") + "-";
  const version = "?v=" + window.AXON_DOCUMENT_VERSION;
  image.decoding = "async";
  image.sizes = sizes;
  image.srcset = [960, 1600, 2560].map(width => base + width + ".webp" + version + " " + width + "w").join(", ");
  image.src = base + "1600.webp" + version;
}
pageTitles.forEach((title, index) => {
  const option = document.createElement("option");
  option.value = index;
  option.textContent = faNumber.format(index + 1) + " · " + title;
  pageSelect.append(option);
});
function showPage(index) {
  window.cancelAxonPdfZoom?.();
  page = Math.max(0, Math.min(pageTitles.length - 1, index));
  zoomed = false;
  document.querySelector("#reader-title").textContent = pageTitles[page];
  pageSelect.value = String(page);
  readerBody.replaceChildren();
  const image = document.createElement("img");
  setDocumentImage(image, page + 1, "(max-width: 680px) calc(100vw - 52px), 936px");
  image.alt = pageTitles[page] + "، صفحه اصلی معرفی‌نامه";
  readerBody.append(image);
  zoomButton.textContent = "بزرگ‌نمایی +";
  readerBody.classList.remove("zoomed");
  previous.disabled = page === 0;
  next.disabled = page === pageTitles.length - 1;
  document.querySelector("#counter").textContent =
    faNumber.format(page + 1) + " از " + faNumber.format(pageTitles.length);
  readerBody.scrollTop = 0;
}
function openPage(index, trigger) {
  opener = trigger;
  showPage(index);
  reader.showModal();
  document.body.style.overflow = "hidden";
}
document.addEventListener("click", event => {
  const trigger = event.target.closest("button[data-page]");
  if (trigger) goToDocumentPage(Number(trigger.dataset.page));
});
function goToDocumentPage(index) {
  document.querySelector("#pdf-page-" + (index + 1))?.scrollIntoView({ behavior: "instant" });
}
studioDetail.addEventListener("click", () => goToDocumentPage(studios[activeStudio].page));
document.querySelector("#close-reader").addEventListener("click", () => reader.close());
reader.addEventListener("close", () => {
  window.cancelAxonPdfZoom?.();
  document.body.style.overflow = "";
  opener?.focus();
});
reader.addEventListener("click", event => {
  if (event.target !== reader) return;
  const bounds = reader.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) reader.close();
});
pageSelect.addEventListener("change", () => showPage(Number(pageSelect.value)));
zoomButton.addEventListener("click", () => {
  if (zoomed) { showPage(page); return; }
  zoomed = true;
  readerBody.classList.add("zoomed");
  zoomButton.textContent = "اندازه عادی −";
  window.renderAxonPdfZoom?.(page + 1, readerBody);
});
previous.addEventListener("click", () => showPage(page - 1));
next.addEventListener("click", () => showPage(page + 1));
reader.addEventListener("keydown", event => {
  if (event.target === pageSelect) return;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    showPage(page + (event.key === "ArrowLeft" ? 1 : -1));
  }
});

const fullPages = document.querySelector("#document-pages");
const jump = document.querySelector("#document-jump");
pageTitles.forEach((title, index) => {
  const option = document.createElement("option");
  option.value = index + 1;
  option.textContent = faNumber.format(index + 1) + " · " + title;
  jump.append(option);
  const article = document.createElement("article");
  article.className = "document-page";
  article.id = "pdf-page-" + (index + 1);
  const head = document.createElement("div");
  head.className = "document-page-head";
  const heading = document.createElement("h3");
  heading.textContent = faNumber.format(index + 1) + " · " + title;
  const enlarge = document.createElement("button");
  enlarge.className = "plain-button";
  enlarge.textContent = "بزرگ‌نمایی ↗";
  enlarge.addEventListener("click", () => {
    openPage(index, enlarge);
  });
  head.append(heading, enlarge);
  const surface = document.createElement("div");
  surface.className = "pdf-surface";
  surface.dataset.page = index + 1;
  const fallback = document.createElement("img");
  fallback.loading = "lazy";
  fallback.width = 1600;
  fallback.height = 900;
  setDocumentImage(fallback, index + 1, "(max-width: 680px) calc(100vw - 34px), (max-width: 920px) calc(100vw - 46px), (max-width: 1288px) calc(100vw - 90px), 1198px");
  fallback.alt = "صفحه " + faNumber.format(index + 1) + " از معرفی‌نامه اصلی";
  surface.append(fallback);
  article.append(head, surface);
  fullPages.append(article);
});
jump.addEventListener("change", () => {
  if (jump.value) document.querySelector("#pdf-page-" + jump.value)?.scrollIntoView({ behavior: "instant" });
});
