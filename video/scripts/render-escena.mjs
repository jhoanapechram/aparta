// Renderiza una escena HTML cuadro por cuadro a MP4 (1920×1080, 30 fps).
// Uso:
//   node scripts/render-escena.mjs escenas/01-caos.html salida/01-caos.mp4
//   node scripts/render-escena.mjs escenas/01-caos.html --cuadros 2,9.5,18   (solo JPG para revisar)
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { renameSync } from "node:fs";
import { resolve, basename } from "node:path";
import { pathToFileURL } from "node:url";

const [html, ...rest] = process.argv.slice(2);
const FPS = 30;
const chrome = process.env.CHROME_PATH || undefined;

const browser = await chromium.launch({ executablePath: chrome });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(pathToFileURL(resolve(html)).href);
await page.evaluate(() => document.fonts.ready);
const dur = await page.evaluate(() => window.DURACION);

const shot = async (t) => {
  await page.evaluate((t) => window.__seek(t), t);
  return page.screenshot({ type: "jpeg", quality: 92 });
};

if (rest[0] === "--cuadros") {
  const { writeFileSync, mkdirSync } = await import("node:fs");
  mkdirSync("salida/cuadros", { recursive: true });
  for (const t of rest[1].split(",").map(Number)) {
    writeFileSync(`salida/cuadros/${basename(html, ".html")}-${t}.jpg`, await shot(t));
  }
  console.log("cuadros listos en salida/cuadros");
} else {
  const out = rest[0];
  const tmp = out.replace(/\.mp4$/, ".tmp.mp4");
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(FPS), tmp], { stdio: ["pipe", "inherit", "inherit"] });
  const total = Math.round(dur * FPS);
  for (let i = 0; i < total; i++) {
    const buf = await shot(i / FPS);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
  }
  ff.stdin.end();
  const code = await new Promise((r) => ff.on("close", r));
  if (code !== 0) throw new Error(`ffmpeg salió con ${code}`);
  renameSync(tmp, out);
  console.log(`${out}: ${total} cuadros, ${dur} s`);
}
await browser.close();
