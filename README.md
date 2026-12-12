# 折纸里的童年长路 · 四季星愿 (`papercraft-film`)

一部基于 **Three.js + 原生 ES Module（零构建）** 打造的 3D 立体折纸互动绘本与一镜到底四季长卷电影。一枚金色 3D 纸飞机串联 **春（弯月拱桥）→ 夏（海滩蓝鲸）→ 秋（银杏热气球）→ 冬（星夜圣诞剧场）** 连续 200 米棉纸立体舞台。

> **如果你正在使用 AI Coding Agent（Claude Code / Codex / Cursor / Antigravity 等）接手本项目，请先阅读 [`AGENTS.md`](./AGENTS.md)**，里面包含完整架构图、工程红线、二次创作路由与自动化验收闭环。

## 双形态体验

- **手机横屏互动版（`app/play.html`）**
  - **乘风飞行闯关**：春幕拱桥右上轻划放飞纸飞机，单指控高 + 360° 桶滚翻，沿途穿过 14 枚金色星愿风环、机尾刷出四季诗句、触发蓝鲸跃海与热气球升空，最终点亮冬夜圣诞树顶星并生成可保存的四季纪念明信片 PNG。
  - **四季八音盒（Toybox）**：随时切换自由漫游模式，支持双指缩放、3D 限幅轨道旋转、陀螺仪视差，以及戳折纸船、召蓝鲸、按粉海螺听潮音、托起热气球、空中接银杏叶、冬夜点星画星座与金齿轮自动演奏。
- **38 秒四季长卷电影版（`app/journey.html`）**
  - 零硬切 38.00 秒连续横向立体长卷，过幕采用 C2 五次 `smootherstep` 丝滑平移，自带导演预览 HUD，支持通过脚本一键确定性导出 1080p 60fps 分享版与母带版 MP4。

## 快速开始

```bash
# 1. 启动本地无缓存静态服务（默认 127.0.0.1:18766）
python3 scripts/serve.py
```

启动后在浏览器打开：
- 互动版（推荐手机横屏或桌面体验）：`http://127.0.0.1:18766/play.html`
- 38 秒四季电影版：`http://127.0.0.1:18766/journey.html`

## 个性化定制姓名与落款（不污染 Git）

项目默认内置脱敏占位名 `小星 · 小愿`，可以通过以下任一方式自定义，且不会触发 Git 变更：

1. **本地私有配置（推荐，已 `.gitignore`）**：
   ```bash
   cp app/seasons/cast.local.example.json app/seasons/cast.local.json
   ```
   编辑 `app/seasons/cast.local.json`：
   ```json
   {
     "sister": "女孩名字",
     "brother": "男孩名字",
     "yearLabel": "2026 冬"
   }
   ```
   本地预览、明信片导出、MP4 导出与自动化验收都会自动读取该文件。

2. **URL 参数临时覆盖（适合静态部署与在线演示）**：
   ```text
   http://127.0.0.1:18766/play.html?sister=小星&brother=小愿
   # 或无名通用落款：
   http://127.0.0.1:18766/play.html?noname=1
   ```

## 自动化验收、静态打包与 MP4 导出

```bash
# 互动版 E2E + 60fps 验收（需先启动 scripts/serve.py，跨平台自动适配 Chromium）
uv run --with pillow --with playwright python3 app/play/verify_play.py

# 电影版 E2E + 60fps + 胶片条验收
uv run --with pillow --with numpy --with playwright python3 app/verify_4seasons.py

# 导出 1080p 60fps 双版本 MP4 到 exports/（加 --public 可导出脱敏公开版，--no-names 导出无名版）
uv run --with pillow --with playwright python3 scripts/build_papercraft_mp4.py --public

# 生成生产静态发布包 dist/（剔除源图与脚本、统一缓存戳、零 404 静态托管）
python3 scripts/build_dist.py
```

## 静态部署

运行 `python3 scripts/build_dist.py` 生成的 `dist/` 即为完整零依赖静态站点（`index.html` 默认直开互动版，同时包含 `journey.html` 电影版），可直接部署到 Cloudflare Workers Assets / Pages、GitHub Pages 或 Vercel。

## 伴熊奇旅 · 四张照片制作一部 25 秒短片

打开 `/bear.html` 可以在浏览器本机试片。默认展示玩具图案。小熊和宝宝的相框乘火车出发，热气球吊起相框，带三颗星星回来。点小熊、车头、气球、相框或月亮会得到动作和声音回应。

### 门店离线使用

运行一次 `python3 scripts/build_bear.py --name 门店制片`，把生成的 `exports/bear/门店制片.html` 交给店员，用桌面 Chrome 打开。这个文件自带布景、三维引擎和钢琴配乐。制片过程可以断网。

1. 点「换照片」→「选四张照片」。建议按特写、玩耍、依偎、挥手的顺序准备好四张照片。首尾共用第一张。
2. 检查四个画面，拖动照片、调整缩放，填写可选的片尾称呼。点「看成片」。
3. 「导出短片」在前台实时录制约 25 秒，目标为 1080p 30fps。有 MP4 编码支持时优先保存 MP4，其他受支持的浏览器会保存 WebM。
4. 离线制片页的「存互动版」会单独生成一个可离线打开的家庭版网页，包含四张裁切后的照片、片尾称呼和互动机关。交付前确认四张照片都属于同一家人。带原片的制片页留在店内。

### 逐帧导出与验收

命令行可通过 `--photos` 按顺序传入四张 JPEG、PNG 或 WebP，使用正方形居中裁切。加 `--video` 会同时输出 1080p 60fps H.264/AAC 电影，需安装 ffmpeg 和 ffprobe。指定不同的 `--name` 避免覆盖上次输出。网页交互调整仅对本次浏览器预览、录制和保存的家庭版生效。

```bash
uv run --with pillow --with playwright python3 scripts/build_bear.py --photos 1.jpg 2.jpg 3.jpg 4.jpg --name 试片 --video
uv run --with playwright python3 scripts/verify_bear.py --record
```

内部合版打样可用 `--sheet` 指向原始的 `spec_infant_bear_1.jpg` 或 `spec_infant_chef_1.jpg`。合版按各自的固定构图取景。顾客原片和内部合版请放在忽略目录或项目外。所有定制文件输出至已忽略的 `exports/bear/`，不会被静态发布脚本收录。
