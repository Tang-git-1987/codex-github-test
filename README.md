# Codex GitHub Test

这是 Tang-git-1987 的第一个 GitHub 工作流测试仓库。

## 学习目标

- 使用 Git 管理版本
- 通过 SSH 连接 GitHub
- 完成本地提交与远程推送

## 工作流

1. 修改文件
2. 暂存变更
3. 创建提交
4. 推送到 GitHub

## 本地预览

直接在浏览器中打开 `index.html`，即可查看学习工作台页面。

- `index.html`：页面结构
- `styles.css`：页面样式
- `app.js`：状态检查交互

## 分支练习

本次页面更新在 `feature/learning-log` 分支中完成，并通过 Pull Request 合并流程验证团队协作方式。

## Issue 驱动开发

Issue #2 用于跟踪学习路线图功能。开发在 `feature/issue-2-learning-roadmap` 分支完成，并在 Pull Request 中使用 `Closes #2` 在合并后自动关闭 Issue。

## 30 秒代码交互视频

![30 秒代码交互视频封面](video/poster.jpg)

[▶ 播放 30 秒 MP4 视频](video/codex-github-30s.mp4)

这个视频把一次真实开发流程压缩为五个阶段：

1. 真实需求
2. Codex 编写并验证代码
3. Git 保存版本
4. GitHub 通过 Issue 与 Pull Request 协作
5. 交付可播放的视频成果

视频规格：1280×720、30fps、900 帧、H.264、时长 30.000 秒。

### 交互源码

在浏览器中打开 `video/index.html`，按空格键暂停或继续，按 `R` 重播。

### 重新生成视频

```powershell
$env:FFMPEG_PATH = "C:\path\to\ffmpeg.exe"
node scripts/render-video.mjs
```
