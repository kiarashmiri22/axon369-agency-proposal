const titles = [
  "پروپوزال آژانس آکسون ۳۶۹", "ما که هستیم؟", "معرفی آکسون",
  "ما چه کار می‌کنیم؟", "فعالیت آژانس", "خانواده آکسون",
  "کارگاه‌ها", "کارگاه معماری", "کارگاه خلاقیت", "کارگاه گرافیک",
  "کارگاه عکس و فیلم", "کارگاه چاپ", "کارگاه دیجیتال", "کارگاه آموزش",
  "چرایی وجود ما", "رویکرد آکسون", "شبکه همکاری", "نمونه مشتریان"
];
const services = [
  [7, "08-1", "طراحی و اجرای فضاهای نمایشگاهی، اداری و فروشگاهی."],
  [8, "09-1", "پرورش ایده‌های خلاق برای ارتباط با مخاطب و رشد برند."],
  [9, "10-1", "طراحی هویت و ارتباطات بصری متناسب با شخصیت برند."],
  [10, "11-1", "عکاسی، فیلم‌برداری و تولید تصویر برای کمپین‌های تبلیغاتی."],
  [11, "12-1", "انتخاب رسانه، متریال و شیوه مناسب برای اجرای چاپ."],
  [12, "13-1", "طراحی وب، تولید محتوا و مدیریت رسانه‌های اجتماعی."],
  [13, "14-1", "آموزش تخصصی در حوزه‌های بازاریابی و کسب‌وکار."]
];
const cards = document.querySelector("#cards");
for (const [index, photo, description] of services) {
  const card = document.createElement("button");
  card.className = "service-card";
  card.dataset.open = index;
  const image = document.createElement("img");
  image.className = "card-image";
  image.src = "assets/photo-" + photo + ".webp";
  image.alt = "";
  image.loading = "lazy";
  const content = document.createElement("div");
  content.className = "card-content";
  for (const [className, value] of [
    ["card-num", "STUDIO / " + String(index - 6).padStart(2, "0")],
    ["card-title", titles[index]], ["card-desc", description], ["card-arrow", "←"]
  ]) {
    const element = document.createElement("span");
    element.className = className;
    element.textContent = value;
    content.append(element);
  }
  card.append(image, content);
  cards.append(card);
}
const reader = document.querySelector("#reader");
const select = document.querySelector("#page-select");
const body = document.querySelector("#reader-body");
const toggle = document.querySelector("#toggle-view");
let current = 0;
let textMode = false;
let opener = null;
titles.forEach((title, index) => {
  const option = document.createElement("option");
  option.value = index;
  option.textContent = new Intl.NumberFormat("fa").format(index + 1) + " · " + title;
  select.append(option);
});
function render() {
  if (!window.proposalPages[current]) textMode = false;
  document.querySelector("#reader-title").textContent = titles[current];
  select.value = String(current);
  body.replaceChildren();
  if (textMode && window.proposalPages[current]) {
    const paragraph = document.createElement("div");
    paragraph.className = "reader-text";
    paragraph.textContent = window.proposalPages[current];
    body.append(paragraph);
  } else {
    const image = document.createElement("img");
    image.src = "assets/page-" + String(current + 1).padStart(2, "0") + ".webp";
    image.alt = titles[current] + "، صفحه اصلی معرفی‌نامه";
    body.append(image);
  }
  toggle.textContent = textMode ? "نمایش صفحه اصلی" : "نمایش متن";
  toggle.disabled = !window.proposalPages[current];
  document.querySelector("#prev").disabled = current === 0;
  document.querySelector("#next").disabled = current === titles.length - 1;
  document.querySelector("#counter").textContent =
    new Intl.NumberFormat("fa").format(current + 1) + " از " + new Intl.NumberFormat("fa").format(titles.length);
  reader.scrollTop = 0;
}
function go(index) {
  current = Math.max(0, Math.min(titles.length - 1, index));
  render();
}
document.addEventListener("click", event => {
  const trigger = event.target.closest("[data-open]");
  if (!trigger) return;
  opener = trigger;
  textMode = false;
  go(Number(trigger.dataset.open));
  reader.showModal();
});
document.querySelector("#close-reader").addEventListener("click", () => reader.close());
reader.addEventListener("close", () => opener?.focus());
reader.addEventListener("click", event => { if (event.target === reader) reader.close(); });
select.addEventListener("change", () => go(Number(select.value)));
toggle.addEventListener("click", () => { textMode = !textMode; render(); });
document.querySelector("#prev").addEventListener("click", () => go(current - 1));
document.querySelector("#next").addEventListener("click", () => go(current + 1));
reader.addEventListener("keydown", event => {
  if (event.target === select) return;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    go(current + (event.key === "ArrowLeft" ? 1 : -1));
  }
});
