# `papercraft-film` — Agent 开发与二次创作指南

> **给接手本仓库的 AI Agent / 开发者**：本项目是一个**零构建、纯静态原生 ES Module + Three.js** 的 3D 立体折纸作品，同时提供**手机横屏互动绘本（`app/play.html`）**与**38 秒一镜到底四季长卷电影（`app/journey.html`）**两条完整体验，以及确定性 1080p 60fps MP4 导出流水线。阅读本文即可直接上手定制人物、修改交互、扩展场景并跑通自动化验收。

---

## 1. 上手必读：项目定位与隐私脱敏配置机制

### 1.1 作品结构与视听基调
- **双角色立体绘本**：姐姐（文静温柔、微笑陪伴与目送；2D/折纸立绘保持清爽五官）与弟弟（机灵爱耍酷、放纸飞机、喜欢操控手感与机关探索）。
- **纯音乐无对白**：原声 F# 大调钢琴曲（`app/assets/audio/four_seasons_piano.mp3`）+ Web Audio 合成纸页翻折、海螺潮音与 F# 大调五声音阶水晶风铃；全片无旁白、无人物开口。
- **200 米连续横向四季舞台（`ACT_STRIDE_X = 52`）**：
  - **春（`x = 0`）**：弯月木拱桥、郁金香、云朵帆船、樱花溪流
  - **夏（`x = 52`）**：海滩长椅、粉海螺、珊瑚礁、跃海蓝鲸
  - **秋（`x = 104`）**：金色银杏谷、手绘拼布热气球、飘落金叶书签
  - **冬（`x = 156`）**：红丝绒星夜剧场、金齿轮八音盒、点亮圣诞树顶星与纪念落款

### 1.2 姓名与落款变量配置（严禁把真实姓名写进受 Git 跟踪的文件！）
所有标题、角色姓名、落款与四季诗句统一由 **`app/seasons/film_config.js`** 导出（Single Source of Truth），读取优先级从高到低为：

1. **URL 查询参数（零文件临时覆盖 / 演示分享）**：
   `?sister=女生名&brother=男生名`（也兼容 `girl` / `boy`，以及可选 `title` / `subtitle` / `year`）。
2. **本地私有覆盖文件（推荐，已 `.gitignore` 永不入库）**：`app/seasons/cast.local.json`
   ```bash
   cp app/seasons/cast.local.example.json app/seasons/cast.local.json
   # 然后编辑 app/seasons/cast.local.json 里的 sister / brother 等字段即可
   ```
   支持字段：`sister`、`brother`、`separator`、`dedicationPrefix`、`yearLabel`、`title`、`subtitle`、`dedicationTitle`、`dedicationSubtitle`、`poems`（按季局部覆盖）。
3. **仓库公开默认占位值**：`film_config.js` 内置脱敏默认值 **`小星 · 小愿`**（`致  小星 · 小愿`）。

> **零 404 机制**：当 `app/seasons/cast.local.json` 不存在时，`scripts/serve.py` 与 `scripts/build_papercraft_mp4.py` 会自动返回 HTTP 200 `{}`；外部纯静态托管（如 GitHub Pages）也会静默回退到默认占位名。双线 E2E 验收脚本会自动读取本地 `cast.local.json`（无则用 `小星` / `小愿`）动态校验落款文案。

### 1.3 私人素材隔离目录（全部 `.gitignore`）
如需为自己或客户定制真人锁脸参考、实拍底照或原始剧本，统一放在以下**已忽略目录**（本机可用，绝不入库）：
- `context/photos/`（真人实拍底照）
- `context/identity/`（素颜锁脸参考）
- `context/character_locked/` & `context/outfit_locked/`（角色三视图与定妆表）
- `context/client/`（客户需求文案或原始剧本）
- `app/frames/verify_play/` & `app/frames/verify_4seasons/`（验片截图可能渲染私有姓名，默认忽略不入库）

---

## 2. 双形态架构与目录地图

静态 Web 根目录为 `app/`（零打包步骤，内置 `app/lib/three.module.js`）：

| 形态 | 入口与核心模块 | 职责与核心体验 |
|---|---|---|
| **手机横屏互动版（主推）** | `app/play.html`<br>`app/play/**` | **Mobile-First 3D 互动绘本**（兼顾 iPad/桌面，竖屏自动旋横渲染）。<br>1. **乘风飞行闯关**：春幕拱桥右上轻划放飞纸飞机 → 单指控高 + 360° 桶滚翻 → 收集 14 枚星愿风环、机尾刷出四季诗句、触发跃海蓝鲸与热气球 → 冬夜磁吸撞亮树顶星通关并导出纪念明信片 PNG。<br>2. **四季八音盒（Toybox）**：随时切入自由漫游、双指缩放、3D 限幅轨道旋转、陀螺仪视差与全场景 Raycast 戳机关。设计背景见 `app/play/BRIEF.md`。 |
| **38s 四季长卷电影版** | `app/journey.html`<br>`app/journey_4seasons.js`<br>`app/seasons/**` | **38.00 秒零硬切一镜到底横向长卷**：<br>- 过幕使用 2.70s 对称 C2 五次 `smootherstep` 平移 + 纸飞机领飞，附导演 HUD（分季切换、时间轴拖拽、自由视角、诗句/配乐开关）。<br>- 用 `scripts/build_papercraft_mp4.py` 单次 WebCodecs 确定性渲染，同时导出 1080p **分享版**与 **60fps 母带版**到 `exports/`。 |

```text
papercraft-film/
├── AGENTS.md                        # 本文件：Agent 开发/定制唯一入口
├── README.md                        # 面向人类用户的项目简介与快速启动
├── app/                             # 静态 Web 根目录（严禁放入任何 .mp4）
│   ├── play.html                    # 互动版入口（手机横屏 / 桌面）
│   ├── play/                        # 互动版模块（单文件均 <= 450 行）
│   │   ├── play_app.js              # 主控编排、渲染质量分层、明信片下载
│   │   ├── play_world*.js           # 200m 长卷容器、天空/雾效与通用辅助
│   │   ├── play_act_{spring,summer,autumn,winter}.js  # 四幕场景与机关彩蛋
│   │   ├── play_flight.js           # 轻划放飞、控高物理、桶滚翻与磁吸终局
│   │   ├── play_toybox.js           # 自由 3D 相机、手势缩放与 Raycast 交互
│   │   ├── play_ui.js / play_audio.js / play_haptics.js
│   │   ├── verify_play.py           # 互动版手机+桌面 60fps E2E 验收
│   │   └── BRIEF.md                 # 互动版玩法与体验设计稿
│   ├── journey.html                 # 电影版入口（默认 4seasons；?act=1|2 兼容旧幕）
│   ├── journey_4seasons.js          # 电影版主控与 C2 跨幕运镜
│   ├── seasons/                     # 共享配置与电影版四幕
│   │   ├── film_config.js           # ★ 单源真值（SSOT）：姓名变量、落款、诗句、配乐、MP4 预设
│   │   ├── cast.local.example.json  # 本地私有配置模板（复制为 cast.local.json 使用）
│   │   ├── stage_primitives.js      # ★ 共享 3D 舞台几何原语：春幕弯月拱桥/溪流/小船、冬幕星灯与树灯遮罩
│   │   ├── seasons_core.js          # ★ 共享时空基准：ACT_STRIDE_X=52、地面、3D 纸飞机、接触阴影
│   │   ├── act1_spring.js .. act4_winter.js
│   │   ├── panorama_bridges.js / paper_plane_trail.js / seasons_hud.js / seasons_music.js
│   │   ├── enabled_acts.json        # 启用幕次开关（spring/summer/autumn/winter/music 全 true）
│   │   ├── extract_season_poses.py  # 洋红底立绘像素锁定抠图 + 质检
│   │   ├── extract_season_props.py  # 洋红底道具抠图 + 质检
│   │   └── SYNC_TO_PLAY.md          # 电影版 → 互动版场景修复对齐清单
│   ├── lib/                         # Three.js 及 paperkit-2d/3d、paper-motion/life/sound/music
│   ├── harness.js                   # 纸艺舞台、光照、DOF/AO 后处理与确定性步进底座
│   ├── poem_modes.js                # 无边框空中绘本诗句与落款渲染
│   ├── assets/                      # 运行时资产：poses/（PNG+WebP）、props/（PNG+WebP）、audio/
│   ├── frames/                      # raw_poses/、raw_props/（洋红底源图）；verify_*/（gitignored）
│   └── verify_4seasons.py           # 电影版 E2E + 60fps + 胶片条自动化验收
├── scripts/
│   ├── serve.py                     # 无缓存本地静态预览服务（默认 127.0.0.1:18766 托管 app/）
│   ├── browser_launch.py            # 跨平台 Playwright 启动封装（macOS Metal / Linux·Windows GPU·SwiftShader 回退）
│   ├── build_dist.py                # 零依赖静态发布打包器（输出 dist/，自动统一缓存号与零 404 占位配置）
│   └── build_papercraft_mp4.py      # 电影版 1080p 60fps 双版 MP4 确定性导出脚本（支持 --public / --no-names）
├── dist/                            # `build_dist.py` 生成的静态发布包（已 gitignore）
├── exports/                         # MP4 交付输出目录（.mp4 已 gitignore，与 app/ 物理隔离）
└── context/
    └── docs/                        # 通用视觉提示词铁律与生图工具排障参考
```

---

## 3. Agent 常见任务快速路由（Playbook）

当用户让你改造或二次创作本仓库时，直接按场景定位，改完务必执行第 5 节的验收闭环：

| 用户需求 | 改动入口 | 注意事项 |
|---|---|---|
| **换主角名字 / 落款 / 年份 / 诗句** | 私有定制：`app/seasons/cast.local.json`（从 `cast.local.example.json` 复制）<br>修改公开默认：`app/seasons/film_config.js` | 禁在 `play_ui.js`、`act4_winter.js` 或测试里硬编码人名；全部读取 `FILM_CONFIG.cast` / `FILM_CONFIG.dedication`。 |
| **换人物立绘或新增季节道具** | 1. 洋红底（`#FF00FF`）原图放入 `app/frames/raw_poses/` 或 `app/frames/raw_props/`<br>2. 运行抠图脚本输出透明 PNG 到 `app/assets/poses/` 或 `props/`<br>3. 同步转 `.webp` 供互动版加载 | 先读 `context/docs/director-prompt-laws.md`；用 `--verify-only` 确认零洋红残留、脚底零悬空、同季帧间偏移 `(0,0)`。 |
| **改互动版飞行物理 / 关卡 / 彩蛋 / UI** | 飞行：`app/play/play_flight.js`、`play_world.js`<br>八音盒：`app/play/play_toybox.js`、`play_act_*.js`<br>UI 与明信片：`app/play.html`、`app/play/play_ui.js` | 源码中无需手写 `?v=` 缓存号；发布时由 `scripts/build_dist.py` 自动注入统一 Git SHA 版本戳。 |
| **改电影版四幕舞台 / 镜头 / 节奏** | `app/seasons/act1_spring.js`..`act4_winter.js`、`app/journey_4seasons.js` | 春幕拱桥/溪流/纸船与冬幕星灯/树灯遮罩已抽到 `app/seasons/stage_primitives.js` 共享；其余舞台同步见 `app/seasons/SYNC_TO_PLAY.md`。 |
| **导出 1080p 60fps 成片 MP4** | 运行 `scripts/build_papercraft_mp4.py` | 默认读取 `cast.local.json`；加 `--public` 导出公开脱敏版（`小星 · 小愿`），加 `--no-names` 导出无名通用版，也可 `--sister` / `--brother` 临时覆写。 |
| **公网静态发布（手机扫码直开）** | 运行 `python3 scripts/build_dist.py` 生成 `dist/` 并部署 | 自动剔除 `frames/` 与脚本、将 `play.html` 同步为 `index.html`、写入 `{}` 避免 `cast.local.json` 404；可用 `--no-names`、`--sister/--brother` 或 `--mobile-only` 定制包体。 |

---

## 4. 必须严守的工程与美术红线（多数由验收脚本强校验）

1. **单文件行数 `<= 450` 行**：`app/play/**`、`app/play.html`、`app/seasons/**`、`app/journey_4seasons.js` 等全部主文件受 `verify_4seasons.py` 与 `verify_play.py` 强制行数断言；新增功能按职责拆模块，禁堆大文件。
2. **`app/` 内严禁出现任何 `.mp4`**：导出脚本强制只写 `exports/`，`verify_4seasons.py` 会扫描 `app/**/*.mp4` 并在发现时直接报错。
3. **视觉禁用清单（已踩坑铁律）**：
   - **禁低仰角平面折纸飞鸟**：11°–15° 低仰角下，用平面 `makeCard` 拼出的折纸飞鸟/海鸥/大雁会缩成生硬细线，严禁重新引入（`verify_play.py` 拦截 `triggerBirds`）。
   - **禁旧版浑天仪**：秋幕已全面切换为手绘拼布热气球 `autumn_hot_air_balloon.png/.webp`，严禁引用 `autumn_astrolabe`（`verify_play.py` 拦截）。
   - **互动版 UI 禁 Emoji**：`app/play.html` 与 `app/play/play_ui.js` 全部使用定制线稿 SVG 与手绘贴图（`verify_play.py` 正则强校验）。
   - **严禁程序员简笔画**：所有核心人物与道具一律走手绘高清抠图 `imageCard`（互动版优先加载 `.webp`）。
4. **3D 纸艺舞台防穿帮细则**：
   - **树根沉地 + 接触阴影**：所有树木与前景道具（如银杏 `y=-0.28`、玫瑰 `y=-0.48`、水母树/珊瑚 `y=-0.22`）必须下沉贴地并挂暖褐接触阴影 `core.makeGroundShadowMesh(...)`。
   - **春幕拱桥不断流 + 不陷脚**：地面必须**先画左右岸止步于桥头的两段步道、后画连续溪流**；桥上人物立绘高度必须写在内部子节点 `root.position.y`，严禁写在 `pop.group.position.y`（折页动画会将其重置为 `0.02` 导致双脚陷入桥板）。
   - **C2 五次曲线运镜**：跨幕平移与书签跳转统一使用 `smootherstep(u) = u*u*u*(u*(u*6 - 15) + 10)` 配合轻微拉远呼吸。
   - **性能底线**：改动后手机横屏与桌面视口均须保持 `>= 55 fps`、零 Console / WebGL / HTTP 4xx+ 报错。
5. **隐私与提交护栏**：提交前确认 `git status` 不含 `cast.local.json`、`context/photos/`、`context/identity/`、`context/client/` 与 `app/frames/verify_*/`。

---

## 5. 标准运行、验收与导出命令（均在仓库根目录执行）

### 5.1 启动本地无缓存预览服务（端口 `18766`）
```bash
python3 scripts/serve.py
# 互动版（手机横屏 / 桌面）: http://127.0.0.1:18766/play.html
# 电影版（38s 四季长卷）    : http://127.0.0.1:18766/journey.html
# 临时指定姓名预览示例      : http://127.0.0.1:18766/play.html?sister=小星&brother=小愿
```

### 5.2 运行双线自动化 E2E + 60fps 验收（每次改代码必跑）
> **前置条件**：先保持 `python3 scripts/serve.py` 运行（监听 `127.0.0.1:18766`）。浏览器启动统一走 `scripts/browser_launch.py`（macOS 自动用 Metal，Linux/Windows 自动选用 GPU 或 SwiftShader 回退，支持 `PLAYWRIGHT_CHANNEL` 覆盖）。
> **视觉必检**：跑完验收后**务必用图像查看工具肉眼检查**生成的 `app/frames/verify_play/contact_sheet.jpg`、`07b_keepsake_postcard.png` 与 `app/frames/verify_4seasons/filmstrip_*.jpg`，不要只看 JSON 报告。

```bash
# 1) 手机横屏互动版验收（输出截图到 app/frames/verify_play/）
uv run --with pillow --with playwright python3 app/play/verify_play.py

# 2) 四季电影版验收（输出胶片条到 app/frames/verify_4seasons/）
uv run --with pillow --with numpy --with playwright python3 app/verify_4seasons.py
```

### 5.3 构建纯静态发布包与导出 1080p 60fps 双版本 MP4
```bash
# 1) 构建零 404、带统一缓存号的生产静态包（输出到 dist/，默认 index.html = play.html）
python3 scripts/build_dist.py
# 可选：--mobile-only（仅互动版 WebP 极简包）  --no-names（无名通用版）  --sister A --brother B

# 2) 导出电影版 1080p 60fps 双版本 MP4 到 exports/（需本机安装 ffmpeg / ffprobe）
uv run --with pillow --with playwright python3 scripts/build_papercraft_mp4.py
# 导出脱敏公开版（忽略本机 cast.local.json，输出 *_公开版_1080p_*.mp4）：
uv run --with pillow --with playwright python3 scripts/build_papercraft_mp4.py --public
# 可选参数：--no-names  --sister 名字A --brother 名字B  --preset share|master|both  --season all|spring|summer|autumn|winter
```

### 5.4 立绘/道具抠图与质检（修改 `raw_poses/` 或 `raw_props/` 后）
```bash
# 仅质检现有透明 PNG
uv run --with pillow --with numpy python3 app/seasons/extract_season_poses.py --verify-only
uv run --with pillow --with numpy python3 app/seasons/extract_season_props.py --verify-only

# 从洋红底原图重新抠图对齐
uv run --with pillow --with numpy python3 app/seasons/extract_season_poses.py --season all
uv run --with pillow --with numpy python3 app/seasons/extract_season_props.py --season all
```
