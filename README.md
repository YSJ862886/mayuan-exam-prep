# 马原备考通 ·《马克思主义基本原理》离线备考与机考模拟系统

纯本地离线运行的期末备考软件（「东方墨韵 · 朱印鎏金」设计风格），完整收录 **三套期末 Word 题库共 1,813 题**，结合「先背知识点（挖空自测）→ 再做章节刷题（24 秒单题配速）→ 30 分钟真实机考模拟 → 错题本与艾宾浩斯抗遗忘复习」科学流程。

---

## 📥 直接下载（按操作系统）

前往 [GitHub Releases v1.0.0](https://github.com/YSJ862886/mayuan-exam-prep/releases/tag/v1.0.0) 或直接点击下方对应系统的直链下载离线包（解压即用，**无需安装 Node.js 或任何依赖**）：

| 适用系统 | 直接下载链接 | 启动方式 |
| :--- | :--- | :--- |
| **macOS** (Apple Silicon / Intel) | [mayuan-exam-prep-macos-v1.0.0.zip](https://github.com/YSJ862886/mayuan-exam-prep/releases/download/v1.0.0/mayuan-exam-prep-macos-v1.0.0.zip) | 解压后双击 `启动软件_Mac.command`（如遇安全拦截，按住 `Control` 键或右键点「打开」即可） |
| **Windows** (Win10 / Win11) | [mayuan-exam-prep-windows-v1.0.0.zip](https://github.com/YSJ862886/mayuan-exam-prep/releases/download/v1.0.0/mayuan-exam-prep-windows-v1.0.0.zip) | 解压后双击 `启动软件_Windows.bat`（无 Python 时会自动用浏览器打开 `dist\index.html`） |
| **Linux** (Ubuntu / Debian / Arch 等) | [mayuan-exam-prep-linux-v1.0.0.tar.gz](https://github.com/YSJ862886/mayuan-exam-prep/releases/download/v1.0.0/mayuan-exam-prep-linux-v1.0.0.tar.gz) | 解压后执行 `./start.sh` |
| **全平台免解压单文件**（含手机 / 平板） | [mayuan-exam-prep-offline-singlefile-v1.0.0.html](https://github.com/YSJ862886/mayuan-exam-prep/releases/download/v1.0.0/mayuan-exam-prep-offline-singlefile-v1.0.0.html) | 下载后直接用任意现代浏览器打开即可离线刷题 |

---

## 目录结构

```
马原备考通/
├── 启动软件_Mac.command      # macOS 双击一键启动
├── 启动软件_Windows.bat      # Windows 双击一键启动
├── start.sh / start.bat      # 命令行启动脚本
├── 原始题库/                  # 原始三套 Word 文档（1机考.docx / 103.docx / 1000.docx）
├── scripts/parse_docx.py     # 三套题库联合解析与校验脚本
├── dist/                     # 打包好的纯离线单文件应用（dist/index.html）
├── public/data/              # questions.json 与 knowledge_notes.json
└── src/                      # React + TypeScript + Tailwind CSS 源码
```

## 收录题库统计（合计 1,813 题）

| 题库 | 来源文件 | 判断题 | 单选题 | 多选题 | 合计 |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `1机考·核心库` | `原始题库/1机考.docx` | 0 | 377 | 232 | 609 |
| `103·期末综合库` | `原始题库/103.docx` | 57 | 222 | 83 | 362 |
| `1000·章节强化库` | `原始题库/1000.docx` | 0 | 841 | 1 | 842 |
| **总计** | **8 章 22 节** | **57** | **1,440** | **316** | **1,813** |

> 注：`1000.docx` 中有 6 道标注为「未标注」的单选题已按 2023 版教材补全参考答案并在解析卡片中注明。

## 开发者本地构建与重新解析

```bash
# 重新解析 原始题库/*.docx 并校验 1813 题
.venv/bin/python scripts/parse_docx.py

# 本地开发与构建离线单文件
npm install
npm run build
```

## 自定义「直接背诵版知识点」

- 内置知识点文件：`public/data/knowledge_notes.json`（已覆盖全部 22 节）。
- 支持使用 `{{关键词}}` 或 `==关键词==` 标记挖空词，亦可在网页右上角「备份与设置」中导入 `.md` 或 `.json` 文件（详见 `public/data/notes/README.md`）。
