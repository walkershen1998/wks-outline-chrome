<p align="center">
  <img src="public/icon/128.png" alt="wks-outline-chrome" width="96" height="96" />
</p>

# wks-outline-chrome

[中文](#中文) | [English](#english)

---

## 中文

一个浏览器扩展：自动提取网页文章的标题（`h1`–`h6`），在页面右侧生成可点击的悬浮大纲，点击即可平滑跳转到对应章节。支持 Chrome 和 Edge（Manifest V3）。

### 功能

- **自动识别正文**：优先在 `article`、`main`、`.markdown-body`、`.post-content` 等正文容器中查找标题，并跳过导航栏、侧边栏、页脚、评论区、页面自带目录等区域。
- **层级缩进**：按标题级别缩进显示，以页面中最高的标题级别为起点。
- **点击跳转**：平滑滚动到对应标题，短暂高亮，并更新地址栏中的锚点（`#id`）。
- **当前章节高亮**：滚动页面时，大纲会自动高亮当前阅读的章节。
- **动态页面支持**：监听 DOM 变化，单页应用或懒加载内容中新增、修改的标题会自动同步到大纲。
- **收起与拖动**：大纲可以收起为一个小图标，图标可拖动到任意位置。收起状态和位置保存在 `chrome.storage.local` 中，所有标签页共享。
- **样式隔离**：面板挂载在 Shadow DOM 中，不会影响页面原有样式，也不会被页面样式影响。
- **中英文**：界面文案跟随浏览器语言（中文 / 英文），扩展商店描述也会本地化。

### 安装

#### 从源码构建

需要 Node.js 18 或更高版本。

```bash
npm install
npm run build        # 构建 Chrome 版本，输出到 .output/chrome-mv3
npm run build:edge   # 构建 Edge 版本，输出到 .output/edge-mv3
```

#### 加载到浏览器

1. 打开 `chrome://extensions`（Edge 为 `edge://extensions`）。
2. 打开右上角的「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择 `.output/chrome-mv3`（或 `.output/edge-mv3`）目录。

### 开发

```bash
npm run dev          # 启动 Chrome 开发模式，支持热更新
npm run dev:edge     # 启动 Edge 开发模式
npm run typecheck    # TypeScript 类型检查
npm test             # 运行单元测试（Vitest + jsdom）
npm run zip          # 打包为 zip，用于上传扩展商店
```

### 项目结构

```
├── entrypoints/
│   └── content.ts            # 内容脚本：创建面板、监听 DOM 变化并刷新大纲
├── components/
│   └── OutlinePanel.ts       # 大纲面板：渲染、跳转、当前章节高亮、收起与拖动
├── utils/
│   ├── extractHeadings.ts    # 定位正文区域、提取可见标题、生成唯一 id
│   ├── panelState.ts         # 收起状态与位置的读写和监听
│   └── i18n.ts               # 界面文案（跟随浏览器语言）
├── assets/
│   └── outline.css           # 面板样式（注入 Shadow DOM）
├── public/
│   ├── icon/                 # 扩展图标
│   └── _locales/             # 中英文文案（zh_CN / en）
├── tests/                    # 单元测试
└── wxt.config.ts             # WXT 与 manifest 配置
```

### 技术栈

- [WXT](https://wxt.dev/)：浏览器扩展开发框架
- TypeScript
- Vitest + jsdom：单元测试

### 权限说明

扩展只申请了 `storage` 权限，用于保存大纲的收起状态和位置。内容脚本在所有网页上运行，只读取页面标题结构，不收集也不上传任何数据。

### 许可证

MIT

---

## English

A browser extension that automatically extracts article headings (`h1`–`h6`) from a web page and shows a clickable floating outline on the right side. Click any item to smoothly scroll to that section. Works with Chrome and Edge (Manifest V3).

### Features

- **Content detection**: Looks for headings inside article containers such as `article`, `main`, `.markdown-body` and `.post-content` first, and skips navigation bars, sidebars, footers, comment sections and the page's own table of contents.
- **Indented hierarchy**: Items are indented by heading level, starting from the highest level found on the page.
- **Click to jump**: Smoothly scrolls to the heading, briefly highlights it, and updates the URL anchor (`#id`).
- **Active section highlight**: The outline highlights the section you are currently reading as you scroll.
- **Dynamic pages**: Watches DOM changes, so headings added or changed by single-page apps or lazy-loaded content are synced to the outline automatically.
- **Collapse and drag**: The outline can be collapsed into a small icon that you can drag anywhere. The collapsed state and position are saved in `chrome.storage.local` and shared across all tabs.
- **Style isolation**: The panel is mounted in a Shadow DOM, so it does not affect the page's styles and is not affected by them.
- **Chinese / English**: UI strings follow the browser language (Chinese / English). The store description is localized as well.

### Installation

#### Build from source

Requires Node.js 18 or later.

```bash
npm install
npm run build        # Build for Chrome, output to .output/chrome-mv3
npm run build:edge   # Build for Edge, output to .output/edge-mv3
```

#### Load into the browser

1. Open `chrome://extensions` (or `edge://extensions` for Edge).
2. Turn on **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select the `.output/chrome-mv3` (or `.output/edge-mv3`) directory.

### Development

```bash
npm run dev          # Start Chrome dev mode with hot reload
npm run dev:edge     # Start Edge dev mode
npm run typecheck    # TypeScript type check
npm test             # Run unit tests (Vitest + jsdom)
npm run zip          # Package as zip for store upload
```

### Project structure

```
├── entrypoints/
│   └── content.ts            # Content script: creates the panel, watches DOM changes, refreshes the outline
├── components/
│   └── OutlinePanel.ts       # Outline panel: rendering, navigation, active highlight, collapse and drag
├── utils/
│   ├── extractHeadings.ts    # Finds the content root, extracts visible headings, generates unique ids
│   ├── panelState.ts         # Reads, writes and watches collapsed state and position
│   └── i18n.ts               # UI strings (follow the browser language)
├── assets/
│   └── outline.css           # Panel styles (injected into the Shadow DOM)
├── public/
│   ├── icon/                 # Extension icons
│   └── _locales/             # Chinese and English messages (zh_CN / en)
├── tests/                    # Unit tests
└── wxt.config.ts             # WXT and manifest config
```

### Tech stack

- [WXT](https://wxt.dev/): browser extension framework
- TypeScript
- Vitest + jsdom: unit testing

### Permissions

The extension only requests the `storage` permission, which it uses to save the outline's collapsed state and position. The content script runs on all web pages and only reads the heading structure. It does not collect or upload any data.

### License

MIT
