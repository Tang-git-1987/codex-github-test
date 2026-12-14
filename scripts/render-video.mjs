import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { once } from "node:events";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fps = Number(process.env.FPS || 30);
const seconds = 30;
const totalFrames = fps * seconds;
const width = 1280;
const height = 720;
const output = path.join(root, "video", "codex-github-30s.mp4");
const inputPage = path.join(root, "video", "index.html");
const port = 9300 + Math.floor(Math.random() * 500);
const profileDir = path.join(os.tmpdir(), `codex-video-render-${process.pid}`);

const chromeCandidates = [
  process.env.CHROME_PATH,
  "C:/Users/29794/AppData/Local/Google/Chrome/Application/chrome.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].filter(Boolean);
const chromePath = chromeCandidates.find((candidate) => fs.existsSync(candidate));
const ffmpegPath = process.env.FFMPEG_PATH || "ffmpeg";
if (!chromePath) throw new Error("Chrome/Edge not found. Set CHROME_PATH.");
if (ffmpegPath !== "ffmpeg" && !fs.existsSync(ffmpegPath)) throw new Error(`FFmpeg not found: ${ffmpegPath}`);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function getJson(url, retries = 80) {
  for (let attempt = 0; attempt < retries; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return await response.json();
    } catch {}
    await sleep(100);
  }
  throw new Error(`Unable to connect to ${url}`);
}

let chrome;
let ffmpeg;
let socket;
try {
  fs.rmSync(profileDir, { recursive: true, force: true });
  chrome = spawn(chromePath, [
    "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
    "--no-default-browser-check", "--disable-extensions", `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`, `--window-size=${width},${height}`, "about:blank",
  ], { stdio: ["ignore", "ignore", "ignore"] });

  const targets = await getJson(`http://127.0.0.1:${port}/json/list`);
  const page = targets.find((target) => target.type === "page");
  if (!page) throw new Error("No Chrome page target found.");
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false, screenWidth: width, screenHeight: height });
  await send("Emulation.setScrollbarsHidden", { hidden: true }).catch(() => {});
  await send("Page.navigate", { url: `${pathToFileURL(inputPage).href}?capture=1` });

  let ready = false;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const result = await send("Runtime.evaluate", { expression: "document.readyState === 'complete' && typeof window.renderFrame === 'function'", returnByValue: true });
    if (result.result?.value) { ready = true; break; }
    await sleep(100);
  }
  if (!ready) throw new Error("Animation page did not become ready.");
  await send("Runtime.evaluate", { expression: "document.fonts.ready.then(() => true)", awaitPromise: true, returnByValue: true });

  const validationTimes = [1000, 3000, 7000, 10000, 14000, 17000, 20000, 23000, 25500, 29000];
  for (const timeMs of validationTimes) {
    const validation = await send("Runtime.evaluate", {
      expression: `(() => {
        window.renderFrame(${timeMs});
        const app = document.querySelector("#app").getBoundingClientRect();
        const issues = [];
        for (const scene of document.querySelectorAll(".scene")) {
          if (Number(getComputedStyle(scene).opacity) < 0.1) continue;
          for (const el of scene.querySelectorAll("*")) {
            const r = el.getBoundingClientRect();
            if (r.width && r.height && (r.left < app.left - 2 || r.right > app.right + 2 || r.top < app.top - 2 || r.bottom > app.bottom + 2)) {
              issues.push(el.className || el.tagName);
            }
          }
        }
        return { issues, scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight };
      })()`,
      returnByValue: true,
    });
    if (validation.exceptionDetails) throw new Error(`Frame validation failed at ${timeMs}ms: ${validation.exceptionDetails.text}`);
    const report = validation.result.value;
    if (report.issues.length || report.scrollWidth > 1280 || report.scrollHeight > 720) {
      throw new Error(`Layout validation failed at ${timeMs}ms: ${JSON.stringify(report)}`);
    }
  }
  process.stdout.write("Validated 10 key frames: no script errors or layout overflow.\n");

  ffmpeg = spawn(ffmpegPath, [
    "-y", "-loglevel", "error", "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", String(fps), "-i", "-",
    "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-movflags", "+faststart", output,
  ], { stdio: ["pipe", "ignore", "pipe"] });
  let ffmpegError = "";
  ffmpeg.stderr.on("data", (chunk) => { ffmpegError += chunk.toString(); });
  const ffmpegDone = new Promise((resolve, reject) => {
    ffmpeg.on("close", (code) => code === 0 ? resolve() : reject(new Error(`FFmpeg exited with ${code}: ${ffmpegError}`)));
  });

  for (let frame = 0; frame < totalFrames; frame += 1) {
    const timeMs = (frame * 1000) / fps;
    const rendered = await send("Runtime.evaluate", { expression: `window.renderFrame(${timeMs})`, returnByValue: true });
    if (rendered.exceptionDetails) throw new Error(`Frame ${frame} failed: ${rendered.exceptionDetails.text}`);
    const shot = await send("Page.captureScreenshot", { format: "jpeg", quality: 86, fromSurface: true, captureBeyondViewport: false });
    const buffer = Buffer.from(shot.data, "base64");
    if (!ffmpeg.stdin.write(buffer)) await once(ffmpeg.stdin, "drain");
    if (frame % fps === 0) process.stdout.write(`Rendering ${frame}/${totalFrames} frames\n`);
  }
  ffmpeg.stdin.end();
  await ffmpegDone;
  const stats = fs.statSync(output);
  process.stdout.write(`Video created: ${output}\nSize: ${(stats.size / 1024 / 1024).toFixed(2)} MB\n`);
} finally {
  try { if (socket?.readyState === WebSocket.OPEN) { socket.send(JSON.stringify({ id: 999999, method: "Browser.close" })); await sleep(500); } } catch {}
  try { socket?.close(); } catch {}
  try { if (chrome && chrome.exitCode === null) chrome.kill(); } catch {}
  try { if (ffmpeg && ffmpeg.exitCode === null) ffmpeg.kill(); } catch {}
  try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch {}
}

