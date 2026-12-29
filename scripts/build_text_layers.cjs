// Run against the local HTTP server after installing playwright-core.
const { chromium } = require("playwright-core");
const fs = require("node:fs");
const path = require("node:path");

(async () => {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" })
  });
  try {
    const page = await browser.newPage();
    await page.goto(process.env.PDF_BUILD_URL || "http://127.0.0.1:8000/");
    const layers = await page.evaluate(async () => {
      const pdfjs = await import("./vendor/pdfjs/pdf.min.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = "./vendor/pdfjs/pdf.worker.min.mjs";
      const loading = pdfjs.getDocument({ url: "./axon-proposal.pdf" });
      const pdf = await loading.promise;
      const result = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const source = await pdf.getPage(i);
        const viewport = source.getViewport({ scale: 1 });
        const container = document.createElement("div");
        container.className = "textLayer";
        container.dir = "ltr";
        container.style.setProperty("--total-scale-factor", "1");
        container.style.setProperty("--scale-round-x", "1px");
        container.style.setProperty("--scale-round-y", "1px");
        const host = document.createElement("div");
        host.style.cssText = "position:absolute;left:-10000px;top:0;width:" + viewport.width + "px;height:" + viewport.height + "px";
        host.append(container);
        document.body.append(host);
        const layer = new pdfjs.TextLayer({ textContentSource: await source.getTextContent(), container, viewport });
        await layer.render();
        result.push([...container.querySelectorAll("span")].map(span => ({
          text: span.textContent, dir: span.dir, style: span.style.cssText
        })));
        host.remove();
      }
      await loading.destroy();
      return result;
    });
    fs.writeFileSync(path.join(__dirname, "../document/text-layers.json"), JSON.stringify(layers));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
