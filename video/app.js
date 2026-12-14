const DURATION = 30000;
const isCapture = new URLSearchParams(location.search).has("capture");
const app = document.querySelector("#app");
const clockTime = document.querySelector("#clock-time");
const timelineFill = document.querySelector("#timeline-fill");
const pipelineStages = [...document.querySelectorAll("#pipeline span")];
const scenes = [...document.querySelectorAll(".scene")];
const replayLayer = document.querySelector("#replay-layer");
const replayButton = document.querySelector("#replay-button");
const demandTyping = document.querySelector("#demand-typing");
const demandCaret = document.querySelector("#demand-caret");
const proofChips = [...document.querySelectorAll(".proof-chip")];
const codeOutput = document.querySelector("#code-output");
const previewFill = document.querySelector("#preview-fill");
const previewCount = document.querySelector("#preview-count");
const previewItems = [...document.querySelectorAll(".preview-item")];
const checkStrip = document.querySelector("#check-strip");
const checkResult = document.querySelector("#check-result");
const terminalOutput = document.querySelector("#terminal-output");
const commitCard = document.querySelector("#commit-card");
const flowNodes = [...document.querySelectorAll(".flow-node")];
const ghState = document.querySelector("#gh-state");
const checkA = document.querySelector("#check-a");
const checkB = document.querySelector("#check-b");
const mergeBanner = document.querySelector("#merge-banner");
const finishMetrics = [...document.querySelectorAll(".metric")];
const stackRow = document.querySelector(".stack-row");
const finishUrl = document.querySelector(".finish-url");

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const smooth = (value, start, end) => {
  const x = clamp((value - start) / (end - start));
  return x * x * (3 - 2 * x);
};

const demandText = "做一个 30 秒的代码交互视频，展示需求如何变成 GitHub 项目。";
const codeText = `<section class="roadmap">
  <h2>学习路线图</h2>
  <ol class="roadmap-list">
    <li class="completed">基础环境</li>
    <li class="completed">分支与 PR</li>
    <li class="current">Issue 驱动开发</li>
    <li class="upcoming">自动化与发布</li>
  </ol>
</section>`;
const terminalLines = [
  { at: 200, text: "PS> git status" },
  { at: 500, text: "On branch feature/issue-4-code-video" },
  { at: 820, text: "Changes to be committed: video/" },
  { at: 1180, text: "PS> git add video/ scripts/" },
  { at: 1660, text: "PS> git commit -m \"Add 30s workflow video (#4)\"" },
  { at: 2130, text: "[feature/issue-4-code-video] Add 30s workflow video (#4)" },
  { at: 2540, text: "3 files changed, 500+ insertions(+)" },
  { at: 2960, text: "PS> git push -u origin feature/issue-4-code-video" },
  { at: 3540, text: "remote: Create a pull request for this branch" },
  { at: 3960, text: "✓ branch pushed to origin" },
];

function formatClock(ms) {
  return `00:${String(Math.floor(ms / 1000)).padStart(2, "0")}`;
}

function setOpacity(el, value) {
  el.style.opacity = value.toFixed(3);
}

function renderFrame(timeMs) {
  const t = clamp(timeMs, 0, DURATION);
  clockTime.textContent = formatClock(t);
  timelineFill.style.width = `${(t / DURATION) * 100}%`;

  document.querySelector(".ambient-a").style.transform = `translate(${Math.sin(t / 4200) * 55}px,${Math.cos(t / 5100) * 36}px)`;
  document.querySelector(".ambient-b").style.transform = `translate(${Math.cos(t / 4700) * 65}px,${Math.sin(t / 3900) * 40}px)`;

  const sceneWindows = [[-400, 3900], [3650, 11900], [11650, 17900], [17650, 23900], [23650, 30400]];
  scenes.forEach((scene, index) => {
    const [start, end] = sceneWindows[index];
    const fadeIn = smooth(t, start, start + 360);
    const fadeOut = 1 - smooth(t, end - 340, end);
    const opacity = clamp(Math.min(fadeIn, fadeOut));
    scene.style.visibility = opacity > 0.001 ? "visible" : "hidden";
    setOpacity(scene, opacity);
    scene.style.transform = `translate3d(0,${(1 - opacity) * 20}px,0) scale(${0.988 + opacity * 0.012})`;
  });

  const stage = t < 3800 ? 0 : t < 11800 ? 1 : t < 17800 ? 2 : t < 23800 ? 3 : 4;
  pipelineStages.forEach((span, index) => {
    span.classList.toggle("done", index < stage);
    span.classList.toggle("active", index === stage);
  });

  const demandChars = Math.floor(clamp((t - 420) / 2150) * demandText.length);
  demandTyping.textContent = demandText.slice(0, demandChars);
  demandCaret.style.opacity = Math.floor(t / 420) % 2 === 0 ? "1" : "0";
  proofChips.forEach((chip) => {
    const at = Number(chip.dataset.at);
    const reveal = smooth(t, at, at + 380);
    setOpacity(chip, reveal);
    chip.style.transform = `translateY(${(1 - reveal) * 12}px)`;
  });

  const codeT = t - 3800;
  const codeChars = Math.floor(clamp((codeT - 260) / 4250) * codeText.length);
  codeOutput.textContent = codeText.slice(0, codeChars);
  const previewProgress = smooth(codeT, 620, 4480);
  previewFill.style.width = `${previewProgress * 100}%`;
  previewCount.textContent = `${Math.min(4, Math.floor(previewProgress * 4 + 0.02))} / 4`;
  previewItems.forEach((item, index) => item.classList.toggle("done", codeT > 1250 + index * 760));
  const checkVisible = codeT > 4520;
  setOpacity(checkStrip, checkVisible ? 1 : 0.3);
  checkStrip.classList.toggle("success", codeT > 4980);
  checkResult.textContent = codeT > 4980 ? "✓ 0 errors" : checkVisible ? "running..." : "waiting";

  const gitT = t - 11800;
  const lines = [];
  for (const line of terminalLines) {
    if (gitT < line.at) break;
    const age = gitT - line.at;
    if (age < 160 && line === terminalLines.filter((item) => gitT >= item.at).at(-1)) {
      lines.push(line.text.slice(0, Math.max(1, Math.floor((age / 160) * line.text.length))));
      break;
    }
    lines.push(line.text);
  }
  terminalOutput.textContent = lines.join("\n");
  if (Math.floor(gitT / 360) % 2 === 0) terminalOutput.textContent += `${lines.length ? "\n" : ""}▌`;
  const commitReveal = smooth(gitT, 4050, 4580);
  setOpacity(commitCard, commitReveal);
  commitCard.style.transform = `translateX(${(1 - commitReveal) * 24}px)`;

  const ghT = t - 17800;
  const flowTimes = [180, 900, 1680, 2480, 3380];
  flowNodes.forEach((node, index) => {
    const reveal = smooth(ghT, flowTimes[index], flowTimes[index] + 280);
    node.classList.toggle("active", ghT >= flowTimes[index]);
    setOpacity(node, 0.34 + reveal * 0.66);
    node.style.transform = `translateY(${(1 - reveal) * 8}px)`;
  });
  const checkStart = 2650;
  const checkPass = 3300;
  checkA.textContent = ghT < checkStart ? "Queued" : ghT < checkPass ? "Running" : "✓ Passed";
  checkA.className = ghT < checkStart ? "" : ghT < checkPass ? "run" : "pass";
  checkB.textContent = ghT < checkStart + 180 ? "Queued" : ghT < checkPass + 180 ? "Running" : "✓ Passed";
  checkB.className = ghT < checkStart + 180 ? "" : ghT < checkPass + 180 ? "run" : "pass";
  const merged = ghT >= 4050;
  ghState.textContent = merged ? "Merged" : "Open";
  ghState.classList.toggle("merged", merged);
  const mergeReveal = smooth(ghT, 4050, 4520);
  setOpacity(mergeBanner, mergeReveal);
  mergeBanner.style.transform = `translateY(${(1 - mergeReveal) * 8}px)`;

  const finishT = t - 23800;
  finishMetrics.forEach((metric, index) => {
    const reveal = smooth(finishT, 450 + index * 280, 870 + index * 280);
    setOpacity(metric, reveal);
    metric.style.transform = `translateY(${(1 - reveal) * 14}px) scale(${0.96 + reveal * 0.04})`;
  });
  setOpacity(stackRow, smooth(finishT, 1750, 2250));
  setOpacity(finishUrl, smooth(finishT, 2250, 2750));
  document.querySelector(".finish-badge").style.opacity = (0.86 + Math.sin(finishT / 260) * 0.08).toFixed(3);
}

function fitPreview() {
  if (isCapture) {
    app.style.setProperty("--scale", "1");
    return;
  }
  app.style.setProperty("--scale", String(Math.min(window.innerWidth / 1280, window.innerHeight / 720)));
}

if (isCapture) {
  document.body.classList.add("capture-mode");
  window.renderFrame = renderFrame;
  fitPreview();
  renderFrame(0);
} else {
  let elapsed = 0;
  let last = performance.now();
  let playing = true;
  const restart = () => {
    elapsed = 0;
    last = performance.now();
    playing = true;
    replayLayer.classList.remove("show");
    renderFrame(0);
  };
  replayButton.addEventListener("click", restart);
  window.addEventListener("keydown", (event) => {
    if (event.code === "Space") {
      event.preventDefault();
      if (elapsed >= DURATION) restart();
      else playing = !playing;
      last = performance.now();
    }
    if (event.key.toLowerCase() === "r") restart();
  });
  window.addEventListener("resize", fitPreview);
  fitPreview();
  renderFrame(0);
  const loop = (now) => {
    if (playing) {
      elapsed += now - last;
      renderFrame(Math.min(elapsed, DURATION));
      if (elapsed >= DURATION) {
        playing = false;
        replayLayer.classList.add("show");
      }
    }
    last = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
