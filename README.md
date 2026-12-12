# 马原备考通 ·《马克思主义基本原理》离线备考与机考模拟系统

「东方墨韵 · 朱印鎏金」设计风格，纯本地离线运行（支持 PWA 添加到手机/电脑主屏幕），完整收录 **三套期末 Word 题库共 1,813 题**（去重后 1,623 题），结合「先背知识点（挖空自测）→ 再做章节刷题（24 秒配速 + 答错直达考点）→ 30 分钟真实机考模拟 → 错题本与艾宾浩斯抗遗忘复习」科学流程。

---

## 🌐 在线直连版（免下载，打开即用）

- **GitHub Pages 在线版**：**https://ysj862886.github.io/mayuan-exam-prep/**
  - 电脑、iPad、手机浏览器直接访问即可，支持 PWA 添加到主屏幕并离线缓存；所有刷题进度与错题记录仅保存在你的本地浏览器中。

---

## 📥 离线包直接下载（按操作系统，v1.2.0）

前往 [GitHub Releases v1.2.0](https://github.com/YSJ862886/mayuan-exam-prep/releases/tag/v1.2.0) 或点击下方对应系统的直链下载离线包（解压即用，**无需安装 Node.js 或任何依赖**）：

| 适用系统 | 直接下载链接 | 启动方式 |
| :--- | :--- | :--- |
| **macOS** (Apple Silicon / Intel) | [mayuan-exam-prep-macos-v1.2.0.zip](https://github.com/YSJ862886/mayuan-exam-prep/releases/download/v1.2.0/mayuan-exam-prep-macos-v1.2.0.zip) | 解压后双击 `启动软件_Mac.command`（如遇安全拦截，按住 `Control` 键或右键点「打开」一次即可） |
| **Windows** (Win10 / Win11) | [mayuan-exam-prep-windows-v1.2.0.zip](https://github.com/YSJ862886/mayuan-exam-prep/releases/download/v1.2.0/mayuan-exam-prep-windows-v1.2.0.zip) | 解压后双击 `启动软件_Windows.bat`（无 Python 时会自动用默认浏览器打开 `dist\index.html`） |
| **Linux** (Ubuntu / Debian / Arch 等) | [mayuan-exam-prep-linux-v1.2.0.tar.gz](https://github.com/YSJ862886/mayuan-exam-prep/releases/download/v1.2.0/mayuan-exam-prep-linux-v1.2.0.tar.gz) | 解压后执行 `./start.sh` |
| **全平台免解压单文件**（含手机 / 平板） | [mayuan-exam-prep-offline-singlefile-v1.2.0.html](https://github.com/YSJ862886/mayuan-exam-prep/releases/download/v1.2.0/mayuan-exam-prep-offline-singlefile-v1.2.0.html) | 下载后直接用任意现代浏览器打开即可离线刷题 |

---

## 🖼️ 实机预览

| 开屏朱印仪式 | 浅色宣纸 · 先背再刷 |
| :---: | :---: |
| ![开屏动画](docs/screenshots/splash.png) | ![学习刷题浅色版](docs/screenshots/study-light.png) |

| 深色墨韵 · 30 分钟全真模考 |
| :---: |
| ![全真模考深色版](docs/screenshots/mock-dark.png) |

---

## ✨ 核心亮点

- **三套题库智能去重**：1,813 道原题一键开启合并去重（精简至 1,623 题），并保留跨库来源标记。
- **先背再刷 + 答错直达考点**：内置 22 节「直接背诵版」知识点与挖空自测；刷题答错后可一键展开本节关联考点与干扰项辨析。
- **极速心流与断点续刷**：支持「单选/判断答对自动连刷」、各小节断点自动定位第一道未刷题、24 秒单题配速提示及全局搜题（`⌘K` / `Ctrl+K`）。
- **考前诊断与艾宾浩斯复习**：自动排行最薄弱的 3 个小节，错 ≥ 2 次题目自动进入「考前红榜」，连续答对 2 次移出错题本。
- **移动端触控优化 + PWA**：支持手机左右滑动切题、底部拇指操作栏与离线安装到主屏幕。

---

## 收录题库统计

| 题库 | 来源文件 | 判断题 | 单选题 | 多选题 | 合计 |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `1机考·核心库` | `原始题库/1机考.docx` | 0 | 377 | 232 | 609 |
| `103·期末综合库` | `原始题库/103.docx` | 57 | 222 | 83 | 362 |
| `1000·章节强化库` | `原始题库/1000.docx` | 0 | 841 | 1 | 842 |
| **总计（去重后 1,623 题）** | **8 章 22 节** | **57** | **1,440** | **316** | **1,813** |

## 开发者本地构建与质量校验

```bash
# 重新解析 原始题库/*.docx 并校验 1813 题
.venv/bin/python scripts/parse_docx.py
python3 -m unittest scripts/test_data_integrity.py

# 本地开发、质量门禁（ESLint + Vitest + 构建）
npm install
npm run check
npm run format:check
```
