# `gflow`（Google Flow CLI）本项目使用与排障手册

> **参考环境**：`gflow-cli v0.108.0`（`~/.local/bin/gflow`）

## 1. 我们在本项目里用 `gflow` 做什么

| 场景 | 命令 / 模型 | 费用模型 | 典型位置 |
|---|---|---|---|
| 首尾帧 / 单首帧图生视频 | `gflow video i2v`（`omni-1.2`） | 消耗 Flow 视频积分 | `scripts/run_v4_videos.py`、`scripts/full60_videos.py`、`scripts/flow_start_end_template.py` |
| 画风迁移与角色/场景参考图 | `gflow image t2i` / `i2i`（`nano2` / `nano-pro` / `nano2-lite`） | **0 积分**（走每日模型配额） | `references/xingui_style/` 素材实验、临时单图验证 |

## 2. Profile 配置与健康检查

数据目录（macOS）：`~/Library/Application Support/gflow-cli/`

排查命令：
```bash
# 1) 查看账号列表与默认账号
gflow auth list

# 2) 验证 Cookie 登录态（不消耗积分；注意：仅测登录态，无法测出提交阶段 WAF 拦截）
gflow auth status --profile <PROFILE_NAME>

# 3) 查看最近报错记录（按最新倒序）
gflow data errors export | head -n 10
```

## 3. 标准调用模板（必须带 `headed`）

### 3.1 轻量单图测试 / 文生图（`nano2`）
```bash
GFLOW_CLI_BROWSER_VISIBILITY=headed gflow image t2i \
  "your English prompt" \
  --model nano2 -n 1 --aspect 16:9 \
  --profile <PROFILE_NAME> \
  --project <EXISTING_PROJECT_ID> \
  --out-file /path/to/out.jpg --json
```

### 3.2 首尾帧图生视频（`omni-1.2`，参考 `scripts/run_v4_videos.py`）
- **上传前预处理**：先将首/尾帧压缩为 `1280×720` `quality=92` JPEG，避免大图触发 `maseQ` 60 秒上传超时。
- **串行与冷却**：单进程执行（可使用文件互斥锁如 `/tmp/papercraft_gflow.lock`），连续提交之间留 `25s` 以上冷却或使用 `--jitter 10-30`。

```bash
GFLOW_CLI_BROWSER_VISIBILITY=headed gflow video i2v \
  --initial-frame /path/to/start_720p.jpg \
  --end-frame /path/to/end_720p.jpg \
  --model omni-1.2 --duration 5 --resolution 720p --aspect 16:9 \
  --project <EXISTING_PROJECT_ID> \
  --out-file /path/to/out.mp4 --json \
  "your neutral visual prompt. Both keep lips gently closed throughout, never speaking. No human speech, no voice, no dialogue, no subtitles."
```

### 3.3 MCP 调用注意
- 如通过 MCP 调用 `gflow`，请在 MCP 配置中为服务设置环境变量 `GFLOW_CLI_BROWSER_VISIBILITY=headed`。
- 如需显式指定，可在生成类 MCP 工具参数中传 `browser_visibility="headed"`。

## 4. 风控与拦截排障对照表

| 报错特征 | 真实原因 | 处理方式 |
|---|---|---|
| `WafRejectionError` (exit 10) / `PUBLIC_ERROR_UNUSUAL_ACTIVITY`，日志含 `visibility=headless` | **macOS `v0.108.0` 无头伪风控**：新版本默认 `auto` 对 `nano2` / `veo-lite` 等直连规格启动 `HeadlessChrome` 签发 reCAPTCHA token，macOS 上会被 Flow 直接拒单（2026-11-29 消融实测确认：同账号切 `headed` 1 分钟后即 0 重试通过） | 强制设置 `GFLOW_CLI_BROWSER_VISIBILITY=headed`（窗口默认离屏 `-30000,-30000`，不挡屏幕），不要继续用默认 `headless` 重试以免攒高风控分 |
| `WafRejectionError` (exit 10) / `PUBLIC_ERROR_UNUSUAL_ACTIVITY`，在 `headed` 下仍触发 | **真实 WAF 频率风控**：累计提交过密（约 10 分钟内 ~14 次易触发），按 Profile 独立计分 | **立即停止重试**；冷却 30–60 分钟（或切到另一备用 Profile），恢复后先用单张 `t2i` 探针验证，再加 `--jitter 10-30` 与 `--project` 续跑 |
| `Flow failed the generation (code 3): PUBLIC_ERROR_MINOR` | **未成年人安全分类器拦截** | 严禁反复硬撞；检查提示词去除年龄/幼童词，改用中性服装视觉指代（如 `the figure in a cream coat`），并检查首尾帧构图/着装细节 |
| `migrated host: no maseQ reply within 60s` | 参考图文件过大导致上传超时 | 转为 `1280×720` JPEG（`quality=92`）后重试 |
| `ui-selector-drift`（提示账户处于 Flow Agent Mode） | Flow 网页停留在 Agent 对话界面，隐藏了经典设置栏 | 手动在该 Profile 浏览器中关闭 Agent 开关切回经典面板，或走直连形态 + `headed` |
