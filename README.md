# 输入框下雪（`@local/composer-snow`）

为 DeepSeek Harness 的消息输入框卡片（`[data-composer-card]`）添加柔和的飘雪动效插件，兼容首页空白输入框、普通会话输入框以及右侧栏嵌入式子会话输入框。

## 功能特性

- **三层景深雪花 + 少量冰晶**：远景微尘、中景飘雪与近景柔光/六角冰晶雪花，配合柔和风场摇曳与闪烁。
- **明暗主题自动适配**：监听 `document.body` 的 `data-ds-dark-theme` 属性，深色模式使用冷白微光，浅色模式使用淡冰蓝白雪，确保在两种背景下都清晰柔和。
- **Claude 主题适配**：所有适配样式均限定在 `body[data-dsh-claude-style]` 下，让霜冻与飘雪完整覆盖 `dsh-claude-style` 的输入框与底部工具栏；不启用 Claude 主题时保持原生 DSH 效果不变。
- **可选边缘积雪**：输入框顶部有极淡的霜光，底部会随落雪逐渐堆积起柔和的微雪丘（高度受限，不影响文字输入和按钮操作）。
- **鼠标微风交互**：鼠标划过输入框时，附近的雪花会被轻轻吹开。
- **工具栏雪花按钮**：在 `conversation.input.right` 注册一个紧凑的雪花图标按钮，点击弹出悬浮面板（使用 `createPortal` 渲染，不被裁剪），可开关下雪、切换雪量（轻雪 / 中雪 / 大雪）、开关边缘积雪和鼠标微风。偏好自动保存在 `localStorage`（`dsh.composer-snow.v1`）。
- **零侵入 & 高性能**：
  - 画布设置 `pointer-events: none` 与 `border-radius: inherit`，绝不拦截点击、选字、拖放文件，也不裁剪输入框上方弹出的菜单。
  - 自动按 `devicePixelRatio`（上限 2x）缩放，并通过 `ResizeObserver` 随多行输入动态适配尺寸。
  - 页面切到后台或系统启用 `prefers-reduced-motion: reduce` 时自动暂停动画。

## 目录结构

- `package.json`：DSH 本地插件包清单（与 `@local/reasoning-slider` 同格式）
- `cordis.patch.yml`：挂载 `composer-snow`
- `index.js`：Host 端空入口
- `client.js`：浏览器端雪花画布引擎与工具栏开关面板
- `icon.svg`：插件图标
- `locale/zh.json`、`locale/en.json`：中英文插件元信息

## 安装方式

与你的本地插件 `@local/reasoning-slider` 一样，将整个 `composer-snow` 目录通过 DeepSeek Harness 的插件管理（本地包 / `cordis.patch.yml`）安装并启用即可。启用后立即生效；关闭或卸载时会自动清理所有画布与事件监听。

## 说明

- 本插件基于标准 `[data-composer-card]` 与 `conversation.input.right` 插槽开发，不依赖修改 DSH 核心代码，升级 DSH 后通常无需重打补丁。
- 如果你想进一步微调雪花大小、下落速度、冰晶比例或积雪厚度，可直接调整 `client.js` 中的 `DENSITY_CONFIG`、`createFlake` 和 `drawDrift`。

## 安装（GitHub 链接）

### 方式一：HTTPS 链接（推荐）

在 DSH 中打开 **插件（Plugins）→ 添加插件（Add plugin）**，粘贴以下链接：

```text
https://github.com/Makesus/dsh-composer-snow
```

仓库是公开的，HTTPS 安装通过匿名 Git 克隆完成，不需要 GitHub 账号、个人访问令牌或 SSH key。

### 方式二：`github:` 简写（备选）

```text
github:Makesus/dsh-composer-snow
```

pnpm 对 `github:` 简写默认使用 SSH，需要该设备已配置 GitHub SSH key。未配置时请使用方式一。

### 方式三：Release `.tgz`（备选，不需要 Git）

从 [v1.1.0 Release](https://github.com/Makesus/dsh-composer-snow/releases/tag/v1.1.0) 下载 `local-composer-snow-1.1.0.tgz`，或在「添加插件」中粘贴该资产的直链：

```text
https://github.com/Makesus/dsh-composer-snow/releases/download/v1.1.0/local-composer-snow-1.1.0.tgz
```
