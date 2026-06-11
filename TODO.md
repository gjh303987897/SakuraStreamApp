# SakuraStreamFrontend TODO

## 项目定位

本客户端是面向普通用户的视频点播桌面应用。

核心目标：

- 用户登录自己的账号。
- 用户浏览后端已经下载并入库的视频。
- 用户同时浏览 Bilibili 和 YouTube 视频库，并按平台和 UP 主/创作者选择视频。
- 用户在客户端内播放视频。
- 用户可以创建、编辑本地播放列表，并把视频加入播放列表。
- 用户可以标记喜爱的视频。
- 用户可以查看和配置观看历史。
- 用户可以把某个 UP 主/创作者或单个视频加入隐私区。
- 用户可以退出当前账号。

明确不属于本客户端范围：

- 视频抓取配置。
- UP 主/创作者监控配置。
- Cookie 管理。
- 手动下载、重载视频。
- yt-dlp 请求队列管理。
- 存储清理策略。
- 用户管理、注册开关等管理员面板功能。

后端接口以 `../videoPlayerHub` 的实现和文档为准，前端不修改后端、不绕过权限。

当前仓库内也保留了一份后端文档副本：

- `./serverDOCS/docsV1/**`：旧版接口文档。
- `./serverDOCS/docsV2/**`：新增转码和多播放版本能力的接口文档。
- `./serverDOCS/docsV3/**`：当前接口文档，新增 HLS profile、manifest 和 segment 播放能力。
- `./serverDOCS/docsV3/API/auth.md`
- `./serverDOCS/docsV3/API/bilibili.md`
- `./serverDOCS/docsV3/API/ytb.md`
- `./serverDOCS/docsV3/API/transcoding.md`
- `./serverDOCS/docsV3/components/transcoding.md`

后续修改接口调用、鉴权、视频播放、封面加载、视频库数据结构前，必须优先查阅 `./serverDOCS/docsV3` 中对应文档；需要确认历史差异时再对比 `./serverDOCS/docsV2` / `./serverDOCS/docsV1`。

## 后续开发流程约束

为了降低重复代码和后续维护成本，后续编写代码前必须执行以下流程：

1. 先查看项目内已有复用文档和相关实现，确认是否已有可复用模块。
2. 优先复用已有 API 客户端、Wails 本地桥接、本地 SQLite Store、页面状态 Hook、通用 UI 组件。
3. 如果发现多个页面共享状态或逻辑，应进行合理的状态提升，避免页面内重复实现。
4. 每新增或提升一个可复用模块，都必须同步编写或更新对应文档。
5. 修改已有可复用模块前，必须先阅读该模块文档，确认职责边界和既有调用方。
6. 不允许为了单个页面临时复制一套相似逻辑，除非文档中明确说明该逻辑不应复用。

计划建立的复用文档目录：

- `docs/frontend/api-client.md`：后端 API 客户端、token 刷新、媒体 URL 规则。
- `docs/frontend/local-store.md`：Wails 本地 SQLite、播放列表、喜爱、历史、隐私规则。
- `docs/frontend/auth-state.md`：登录状态、后端地址配置、用户信息恢复。
- `docs/frontend/library-state.md`：视频库、UP/创作者、隐私过滤、视频列表状态。
- `docs/frontend/player-state.md`：播放器上下文、播放队列、播放模式、历史写入。
- `docs/frontend/playback-profiles.md`：播放版本固定优先级、播放前自动选择、profile 显式传参规则。
- `docs/frontend/reusable-components.md`：通用页面状态、视频卡片、封面、对话框等组件。
- `docs/frontend/i18n-theme.md`：中英文国际化和明暗主题规范。

## 当前问题与新增需求

以下问题来自 2026-06-09 的手动运行反馈，后续需要逐一修复或实现。

### P0 缺陷

1. 进入视频库时报错并可能白屏。
   - 错误：`null is not an object (evaluating 'rules.some')`
   - 初步判断：隐私规则列表可能为 `null`，普通视频库过滤逻辑没有做空值兜底。
   - 修复要求：所有隐私过滤函数必须把 `null/undefined` 规则列表当作空数组处理。
   - 当前进展：已增加 `frontend/src/lib/collection.ts` 的 `asArray`，并让 `frontend/src/lib/privacy.ts` 支持 `null/undefined` 规则列表。

2. 进入隐私空间时报错。
   - 错误：`null is not an object (evaluating 'rules')`
   - 初步判断：隐私空间读取本地规则或分组渲染时没有处理 `null`。
   - 修复要求：隐私规则读取、分组、渲染都必须有空数组兜底和错误态。
   - 当前进展：隐私空间已使用 `asArray` 处理规则、分组和视频数组。

3. 点击“喜爱”会直接白屏。
   - 可能范围：喜爱内置播放列表读取、本地 Wails bridge 返回值、空列表渲染或路由播放器入口。
   - 修复要求：喜爱页面必须支持空列表；本地接口返回 `null` 时要兜底为空数组；页面必须显示错误态而不是白屏。
   - 当前进展：已增加 `useFavorites()`，喜爱页面改为安全数组渲染，并接入页面级错误边界与 i18n 文案。

4. 进入播放列表会白屏。
   - 可能范围：播放列表数组、本地 SQLite 返回值、播放列表封面、详情页路由参数或拖拽排序状态。
   - 修复要求：播放列表页和详情页必须支持空数据、缺失播放列表、空 items、异常返回，并显示可恢复错误态。
   - 当前进展：已增加 `usePlaylists()` 和 `usePlaylistDetail()`，播放列表页面和详情页改为安全数组渲染，加入播放列表弹窗也统一复用安全数组处理。

5. 运行日志中出现后端/媒体通道异常，需要排查。
   - 日志：`Unsolicited response received on idle HTTP channel starting with "HTTP/1.1 400 Bad Request\r\n\r\n"; err=<nil>`
   - 修复要求：排查是否由视频/封面请求、`access_token` 拼接、后端地址、refresh cookie 或 Wails WebView fetch 行为引起。
   - 注意：不得修改后端；如需判断接口行为，先查 `./serverDOCS`，再只读后端源码。

6. 运行日志中出现 macOS 输入法/键盘相关系统日志，需要确认影响。
   - 日志：
     - `TSM AdjustCapsLockLEDForKeyTransitionHandling - _ISSetPhysicalKeyboardCapsLockLED Inhibit`
     - `error messaging the mach port for IMKCFRunLoopWakeUpReliable`
   - 初步判断：可能是 macOS WebView/输入法系统日志，不一定是应用缺陷。
   - 后续要求：如果 UI 输入框、快捷键、PIN 输入无异常，则记录为非阻塞系统日志；如输入异常再定位。

7. 部分视频无法播放，但部分视频可以播放，需要进一步确认原因。
   - 反馈：用户观察到同一客户端内有些视频可以播放，有些视频不能播放。
   - 初步可能原因：
     - 视频文件编码或封装格式不被当前 Wails WebView / HTML5 video 支持。
     - 后端播放接口返回的 `Content-Type`、Range 响应或状态码对某些文件不一致。
     - `?access_token=` URL 鉴权、token 过期、后端地址拼接或特殊字符编码导致个别请求失败。
     - 视频记录虽然显示为 `stored`，但实际文件缺失、路径不属于系统视频目录或后端返回统一 JSON 错误。
     - 文件来自 YouTube/Bilibili 不同下载格式，某些为浏览器无法直接解码的格式。
   - 已查文档：
     - Bilibili 播放接口 `GET /api/v1/admin/bilibili/stored/videos/{vid}/play` 支持 video 标签 `?access_token=<jwt-token>`，成功响应为视频流并支持 Range，文档示例 `Content-Type: video/mp4`。
     - YouTube 播放接口 `GET /api/v1/admin/ytb/stored/videos/{vid}/play` 也支持 video 标签 `?access_token=<jwt-token>`，仅 `storage_status=stored` 且路径属于系统视频目录的视频可播放。
   - 排查要求：
     - 播放器页面面向普通用户时不再展示详细诊断字段，不展示 `MediaError` code、播放 URL、响应状态、`Content-Type`、Range 等技术细节。
     - 播放失败时只显示简洁提示，例如“当前视频格式暂不支持播放”。
     - 详细诊断信息应写入本地错误日志，包括 `video.error.code/message`、平台、`vid`、当前 profile、响应状态、媒体响应头、后端消息等。
     - 对可播放与不可播放样本分别检查网络响应状态、`Content-Type`、`Content-Range`、文件扩展名和浏览器 media error code，但这些信息只在开发者日志中查看。
     - 如确认是编码兼容问题，前端只显示简洁格式不支持提示；后端是否需要转码能力另行记录，不在前端擅自修改。
     - 不得修改后端；如需确认接口行为，先查 `./serverDOCS`，再只读后端源码。
   - 当前进展：已删除播放器页面中面向普通用户的 `MediaError`、播放 URL、响应状态和响应头等详细展示；播放失败时只显示简洁的不支持格式提示。播放器通过 `api.probePlaybackURL()` 按当前 profile 类型探测 `/play` 或 HLS manifest，收集响应状态、`Content-Type`、`Content-Range`、`Accept-Ranges`、`Content-Length` 和后端错误消息，并把这些技术信息写入隐藏开发者日志。
   - 2026-06-09 用户提供的不可播放样本：
     - 平台：Bilibili
     - `vid`：`321583373262786560`
     - `HTMLMediaElement.error.code`：`4`
     - 前端提示：当前视频可能使用了播放器不支持的编码或封装格式。
     - 探测响应：`HTTP 206`、`Content-Type: video/mp4`、`Content-Length: 2`、`Content-Range` 为空、`Accept-Ranges` 为空。
     - 初步判断：鉴权和文件读取大概率正常，因为播放接口返回了 `206`；更可能是 MP4 容器内实际视频/音频 codec 不被当前 Wails WebView/HTML5 video 支持，或服务端 Range 响应头信息不完整导致 WebView 兼容性受影响。
   - 后续解决方案候选：
     - 优先方案：后端下载/重载时统一产出 WebView 友好的播放格式，例如 MP4 容器 + H.264/AVC 视频 + AAC 音频，并保留 `faststart`，从源头保证普通播放器可直接播放。
     - 兼容方案：后端增加按需转码或“兼容副本”机制，对检测为不兼容的文件生成可播放副本；前端只读取后端给出的可播放 URL。
     - 前端补救：普通播放器只提示格式不支持；详细诊断进入开发者日志。前端不能单独修复 codec 不支持问题。
     - 辅助排查：后端或管理员工具应提供 `ffprobe`/媒体信息查看，确认样本真实 codec、profile、像素格式、音频编码和 moov atom 位置。
   - 2026-06-10 后端 V2 变更：
     - 新增 `docsV2/API/transcoding.md` 和 `docsV2/components/transcoding.md`。
     - Bilibili / YouTube 视频列表新增媒体信息和转码字段，例如 `video_codec`、`audio_codec`、`container_format`、`duration_seconds`、`bit_rate`、`width`、`height`、`transcode_status`、`available_video_profiles`、`current_video_profile`。
     - 播放接口新增 `profile` 查询参数，不传时使用后端 `current_video_profile`。
     - 新增普通用户可访问的 profile 列表接口：
       - `GET /api/v1/admin/bilibili/stored/videos/{vid}/profiles`
       - `GET /api/v1/admin/ytb/stored/videos/{vid}/profiles`
   - 2026-06-11 后端 V3 变更：
     - 新增 `h264-hls`、`h265-hls` profile。
     - profile 响应新增 `kind`、`segment_dir`、`segment_count`。
     - `kind=file` 继续走 `/play?profile=...`；`kind=hls` 走 `/hls/{profile}/playlist.m3u8` 和 manifest 内的 segment API。
   - 当前进展：前端已接入 V3 profile 列表和 HLS 播放规则，播放器顶部“播放版本”会显示 HLS/file 类型；播放 URL 和诊断探测都会携带用户选择的 `profile` 并根据 `kind` 选择 `/play` 或 HLS manifest。诊断探测结果已从播放器页面转移到隐藏开发者日志。

8. HLS 播放可以加载但无法拖动进度条，需要排查 seek 能力。
   - 反馈：`h264-hls` 视频可以请求 playlist 和多个 `.ts` segment，但播放器进度条无法拖动/seek。
   - 样本：
     - 平台：Bilibili
     - `vid`：`319768870103552000`
     - profile：`h264-hls`
     - playback kind：`hls`
     - 标题：上海出发去丹东，飞机到沈阳转大巴，走一条不一样的路线去思密达，又是一次韩国出差行
   - 前端日志要点：
     - `media_error_code=0`，`media_error_key=player.mediaErrorUnknown`。
     - HLS manifest 探测 `HTTP 200`，`Content-Type=application/vnd.apple.mpegurl; charset=utf-8`。
     - `Content-Range`、`Accept-Ranges`、`Content-Length` 为空。
     - 播放 URL 为 `/api/v1/admin/bilibili/stored/videos/{vid}/hls/h264-hls/playlist.m3u8?access_token=[redacted]`。
   - 后端日志要点：
     - `/profiles` 返回 `200`。
     - `/hls/h264-hls/playlist.m3u8` 返回 `200`。
     - `/hls/h264-hls/segments/segment_00000.ts` 到至少 `segment_00009.ts` 返回 `200`。
     - 同一批日志中另有 `320130849343279104` 的 HLS playlist 和 segment 请求也返回 `200`。
   - 初步判断：鉴权和 HLS 文件读取大概率正常；问题更可能在 HLS manifest 是否提供 VOD 可 seek 所需信息、segment 时长/playlist 元数据、Vidstack/hls.js seekable range 识别，或前端错误处理误把 seek/loading 状态当成 media error。
   - 后续排查：
     - 检查 manifest 是否包含 `#EXT-X-PLAYLIST-TYPE:VOD`、`#EXT-X-ENDLIST`、稳定的 `#EXTINF` 时长和正确 segment URL。
     - 在前端开发者日志中记录 HLS/Vidstack 的 `duration`、`seekable`、`buffered`、`currentTime`、`readyState`、hls.js fatal/non-fatal error detail。
     - 验证同一视频的 `h264-mp4` 或 `original` 是否可以 seek，用于区分 HLS 特有问题和播放器控件问题。
     - 只读后端文档/源码确认 HLS manifest rewrite 是否会影响 seek；不得直接修改后端。
   - 当前进展：已在前端强制 HLS 走本地 `hls.js`，播放前会拉取 manifest 并生成规范化 blob manifest，补齐 `#EXT-X-PLAYLIST-TYPE:VOD` / `#EXT-X-ENDLIST`，同时把 segment URI 改写为绝对 URL；已增加 HLS manifest 规范化、hls.js 错误、`duration` / `seekable` / `buffered` / `currentTime` / `readyState` 诊断日志。仍需在 Wails 实际播放样本 `319768870103552000` 上复测拖动进度条。

9. 播放器全屏按钮不可用。
   - 反馈：Vidstack 播放器控制栏中的全屏按钮点击后不可用或无法进入全屏。
   - 期望行为：
     - 点击全屏后只让视频播放器本体进入全屏。
     - 右侧播放列表不进入全屏视图。
     - 如果当前 Wails WebView 或系统限制不支持全屏，应给出清晰但不打断播放的提示。
   - 初步可能范围：Vidstack fullscreen provider 绑定、播放器容器 ref、CSS `fullscreen` 样式、Wails WebView 全屏能力、按钮事件被覆盖或禁用状态判断错误。
   - 后续排查：
     - 记录点击全屏时的前端错误、Vidstack fullscreen state、`document.fullscreenEnabled`、`document.fullscreenElement`。
     - 确认全屏目标元素是否为播放器根节点，而不是页面布局容器或右侧播放列表。
     - 验证 Wails WebView 环境是否支持标准 Fullscreen API；如果不支持，前端需要显示明确提示。
   - 当前进展：已隐藏 Vidstack 社区皮肤内置全屏按钮，改用前端自定义全屏按钮；按钮优先对播放器 shell 使用标准 Fullscreen API，失败时尝试 WebKit/provider fallback，并在不可用时显示提示和写入开发者日志。仍需在 Wails 实际窗口中确认系统全屏能力。

10. 播放器画中画按钮不可用。
   - 反馈：Vidstack 播放器控制栏中的画中画按钮点击后不可用或无法进入 PIP。
   - 期望行为：
     - 如果当前 WebView/系统支持 PIP，点击后进入画中画。
     - 如果当前 WebView/系统不支持 PIP，点击后弹出错误通知。
     - PIP 不可用不应影响普通播放、暂停、进度控制和播放版本切换。
   - 初步可能范围：Wails WebView 不支持 Picture-in-Picture API、Vidstack PIP provider 状态识别错误、按钮禁用状态未正确反映能力、PIP 错误没有进入现有错误通知/开发者日志。
   - 后续排查：
     - 记录点击 PIP 时的前端错误、Vidstack PIP state、`document.pictureInPictureEnabled`、video `disablePictureInPicture` 状态。
     - 区分“环境不支持 PIP”和“前端事件/状态绑定失败”两类结果。
     - 如果确认环境不支持，需要隐藏或禁用 PIP 按钮并显示可理解提示；不修改后端。
   - 当前进展：已隐藏 Vidstack 社区皮肤内置 PIP 按钮，改用前端自定义 PIP 按钮；按钮优先使用标准 Picture-in-Picture API，再尝试 WebKit presentation mode 和 Vidstack provider fallback，不可用时显示提示并写入开发者日志。仍需在 Wails 实际窗口中确认 WebView 是否支持 PIP。

### P1 新增能力

1. 增加 i18n 国际化支持。
   - 第一阶段支持中文和英文。
   - 所有页面文字、按钮、错误提示、空状态、播放模式、设置项都应走 i18n。
   - 语言选择应保存到本地设置。
   - 默认语言可以跟随系统或使用中文，具体实现前再确认。
   - 当前进展：已增加 `I18nProvider`、中英文词典、插值能力和语言本地设置；AppShell、登录、设置、视频库、创作者视频、播放列表、喜爱、历史、隐私空间、播放器、通用状态组件、视频卡片和播放列表弹窗的核心用户文案已接入 i18n。

2. 支持明亮模式和暗黑模式。
   - 至少支持 `light` 和 `dark` 两种主题。
   - 主题选择应保存到本地设置。
   - MUI theme、页面背景、卡片、边框、播放器侧栏、对话框都要适配。
   - 当前进展：已增加 `AppThemeProvider`、明暗主题本地设置，并清理主要页面的浅色硬编码边框/背景；视频画布仍保留黑色背景以符合播放器预期。

3. 增加轻量 UI 动效，让界面减少生硬感。
   - 反馈：部分 UI 交互和页面状态切换比较生硬。
   - 目标：只增加克制、简单、不会影响性能和可用性的动效。
   - 可优先考虑：
     - 页面内容进入时的轻微 fade/slide。
     - 卡片 hover 的 transform、阴影或边框过渡。
     - 列表项添加/移除/拖拽时的过渡反馈。
     - 弹窗、空状态、加载状态的轻微过渡。
     - 播放器侧边列表当前项切换的过渡。
   - 约束：
     - 不使用夸张动画，不影响桌面应用的工具感。
     - 动画应复用 MUI theme transitions 或封装通用组件/样式。
     - 如果抽出通用动效组件或样式，必须同步更新 `docs/frontend/reusable-components.md` 或新增动效复用文档。
   - 当前进展：已新增 `frontend/src/lib/motion.ts`，提供 `pageEnterSx`、`interactiveCardSx`、`listItemMotionSx`、`imageRevealSx`；已应用到主要页面进入、视频/播放列表/历史/喜爱/隐私列表项、可点击卡片、封面加载和播放器侧边列表，并更新 `docs/frontend/reusable-components.md`。
   - 当前进展：已新增共享 `FavoriteButton` 组件；播放器页和 UP 主视频列表页喜爱按钮已改为局部动效反馈，点击后心形按钮缩放、显示短暂粒子和浮层提示，不再把“已加入喜爱/已取消喜爱”作为顶部 Alert 展示；失败错误仍使用顶部提示。

4. 播放器必须按固定优先级指定播放版本。
   - 最新决策：不要做“用户可配置优先播放版本”功能，设置页不增加该配置。
   - 要求：前端必须在播放前根据后端 profile 列表选择一个具体 profile，并在播放 URL 中显式传递 `profile`。
   - 固定优先级：
     - 第一优先：后端默认，即 profile 列表接口返回且确实可用的 `current_profile`。
     - 第二优先：`h264-hls`。
     - 第三优先：`h264-mp4`。
     - 第四优先：`h265-mp4`。
     - 第五优先：`h265-hls`。
     - 兜底：`original` 或 profile 列表中的第一个可用版本。
   - UI 文案使用友好名称：
     - `current_profile`：后端默认。
     - `h265-mp4`：H.265。
     - `h264-mp4`：H.264。
     - `h265-hls`：H.265 HLS。
     - `h264-hls`：H.264 HLS。
     - `original`：原始文件。
   - 播放器仍允许用户在当前页面临时切换播放版本；临时选择只影响当前播放页面/当前视频，不保存为设置。
   - 如果按固定顺序发生回退，可以显示轻提示；但不提供关闭该提示的设置项。
   - 当前进展：已新增 `frontend/src/lib/playbackProfiles.ts` 和 `docs/frontend/playback-profiles.md`；播放器会先读取 profile 列表，按后端默认、`h264-hls`、`h264-mp4`、`h265-mp4`、`h265-hls`、`original`、首个可用版本的顺序选择，并始终调用带具体 `profile` 和 `kind` 的播放 URL 与诊断 URL。列表加载完成前不会挂载播放器源或创建播放 URL；列表加载失败时才使用视频摘要字段或 `original` 作为明确兜底 profile。

5. 将前端播放器 UI 更换为 Vidstack。
   - 目标：只更换前端播放器控制层和视觉体验，不更换播放器内核，不把该任务作为编码兼容性解决方案。
   - 底层播放仍依赖 Wails WebView / HTML5 video；不支持的 codec 仍通过后端转码/profile 解决。
   - 用 Vidstack 替换当前原生 `<video controls>` 控制条。
   - 必须保留现有播放上下文能力：
     - 从视频库、播放列表、喜爱、历史、隐私空间进入播放器。
     - 播放历史写入和隐私空间不写历史。
     - 播放失败简洁提示和开发者日志。
     - profile 显式传参和诊断探测。
   - 倍速播放移入播放器内部菜单，继续使用固定倍速：`0.5 / 0.75 / 1 / 1.25 / 1.5 / 2`。
   - 视频版本切换移入播放器内部：
     - 首选放入播放器设置菜单，显示为“播放版本”。
     - 如果播放器默认设置菜单不适合扩展，接受在播放器控制层内做视觉一致的自定义按钮作为 fallback。
     - 版本文案继续使用友好名称：后端默认、H.265、H.264、原始文件。
   - 切换视频版本时必须尽量保持播放进度。
     - 例如从 03:20 切换 H.265 到 H.264，应在新 profile 加载后回到 03:20。
     - 尽量保持切换前的播放/暂停状态。
   - 播放模式移入播放器内部：
     - 单个播放。
     - 单个循环。
     - 列表播放。
   - 启用播放器控制按钮：
     - 音量调节。
     - 静音。
     - 画中画 PIP。
     - 全屏。
   - 全屏行为：
     - 全屏只显示视频播放器本体。
     - 右侧播放列表不进入全屏视图。
   - PIP 行为：
     - 如果当前 WebView/系统不支持 PIP，用户点击后弹出错误通知。
     - 不因为 PIP 不可用而影响普通播放。
   - 播放列表显示：
     - 右侧播放列表仍保留在播放器页面常规布局中。
     - 播放列表不属于播放器内部控件，仍由页面负责上下文导航。
   - i18n 和主题：
     - Vidstack 内部按钮、菜单、错误提示要支持中文和英文。
     - Vidstack 样式要适配明亮/暗黑主题。
   - 复用要求：
     - 应封装播放器组件，例如 `VidstackVideoPlayer` 或同等职责组件。
     - Vidstack 实例创建、事件绑定、销毁、profile 切换恢复进度等逻辑不应散落在页面中。
     - 实现时同步更新 `docs/frontend/player-state.md` 和 `docs/frontend/reusable-components.md`，必要时新增播放器集成文档。
   - 当前进展：已安装 `@vidstack/react`，新增 `frontend/src/components/VidstackVideoPlayer.tsx`，播放器页已改为 Vidstack 控制层；倍速、播放版本和播放模式使用播放器内部自定义按钮菜单；PIP、全屏、音量和静音按钮由 Vidstack 社区皮肤和自定义兜底控件提供；PIP 不支持时会显示错误通知；切换播放版本时会记录并恢复播放进度和播放/暂停状态。播放源通过 Vidstack `MediaPlayer` 加载，媒体事件继续落到原生 video 事件监听，并保留 8 秒未加载 metadata 的错误兜底，确保进入现有错误日志路径。

6. 增加开发者模式与错误日志页面。
   - 背景：播放器失败诊断信息不应直接显示给普通用户，但仍需要保留给开发/排查使用。
   - 设置项：
     - 新增“开发者模式”开关，默认关闭。
     - 开发者模式关闭时，日志页面在导航中隐藏，普通用户看不到日志入口。
     - 开发者模式开启时，显示日志页面入口。
     - 新增“错误日志保留天数”设置，默认 `3` 天。
     - 用户可以修改错误日志保留天数。
   - 日志页面：
     - 默认隐藏，只在开发者模式开启后可见。
     - 显示本地记录的错误日志。
     - 支持按时间倒序查看。
     - 第一版支持清空日志；后续可考虑筛选级别和错误来源。
   - 本地日志数据：
     - 按当前 `AGENTS.md` 约束，第一版存储在前端本地持久化中，不写入后端，不新增 Wails Go Export 方法。
     - 后续如必须改为 SQLite 日志，需要先由 Wails/后端侧提供明确 binding，再由前端接入。
     - 至少记录：时间、错误来源、错误级别、简短消息、详细 JSON、相关平台、视频 `vid`、当前 profile。
     - 播放器媒体错误需要记录 `HTMLMediaElement.error.code`、简短错误类型、平台、视频 ID、播放 profile、播放 URL 或脱敏 URL、probe 响应状态、`Content-Type`、`Content-Range`、`Accept-Ranges`、`Content-Length`、后端错误消息。
     - API、本地 Wails 调用、页面级 ErrorBoundary 后续也可以接入该日志能力。
     - 日志按保留天数自动清理，默认保留 3 天。
   - 播放器用户体验：
     - 播放失败时，普通播放器页面只显示简洁提示，例如“当前视频格式暂不支持播放”。
     - 不再在播放器页面直接显示 `MediaError`、响应状态、Content-Type、Range、播放 URL 等详细信息。
     - 详细信息仅写入本地日志，并只能通过开发者模式下的日志页面查看。
   - 复用要求：
     - 新增或提升本地日志 API 时，必须更新 `docs/frontend/local-store.md`。
     - 新增日志页面和开发者模式设置时，必须更新 `docs/frontend/i18n-theme.md`、`docs/frontend/reusable-components.md` 和路由/导航相关说明。
     - 播放器错误展示改动必须同步更新 `docs/frontend/player-state.md`。

### P1 代码质量与复用整改

1. 抽象并复用安全数组工具。
   - 目标：避免 `rules.some`、`items.map`、`playlists.filter` 等在 `null` 上崩溃。
   - 预期模块：`frontend/src/lib/collection.ts` 或同等职责模块。
   - 必须配套文档：`docs/frontend/reusable-components.md` 或专门的 `docs/frontend/collection-utils.md`。

2. 抽象隐私过滤状态。
   - 当前视频库、视频列表、播放器、隐私空间都涉及隐私规则。
   - 应提升为复用 Hook 或 service，统一处理 `null`、加载、错误、过滤。
   - 必须配套文档：`docs/frontend/library-state.md`。

3. 抽象本地列表加载状态。
   - 播放列表、喜爱、历史都依赖本地 SQLite 返回数组。
   - 应统一空数组兜底、错误态、刷新、删除后更新。
   - 必须配套文档：`docs/frontend/local-store.md`。

4. 抽象页面级错误边界。
   - 当前白屏说明页面异常没有被捕获。
   - 应增加 React Error Boundary，保证单页崩溃时显示错误信息和恢复操作。
   - 必须配套文档：`docs/frontend/reusable-components.md`。
   - 当前进展：已增加 i18n-aware `ErrorBoundary`，并在路由级使用 `resetKey={location.pathname}`，页面渲染异常时显示恢复入口而不是白屏。

5. 后续修复前必须先整理可复用模块文档。
   - 修复白屏问题时，不允许只在单个页面散落 `?? []`。
   - 应先定义统一的空值兜底策略和复用工具，再逐页替换。

## 已确认功能

### 1. 登录页面

用户需要可以登录自己的账号。

第一版只做登录和登出，不做注册、修改密码、用户管理。

TODO：

- 允许用户配置后端地址，不固定为本地地址。
- 保存用户配置的后端地址。
- 提供用户名和密码输入框。
- 调用后端登录接口获取 JWT。
- 保存当前登录状态。
- 登录成功后进入视频库页面。
- 登录失败时显示明确错误提示。
- 应支持 token 过期后的刷新或重新登录流程。

相关后端接口：

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `GET /api/v1/users/me`

验收标准：

- 用户可以配置后端地址并登录对应后端服务。
- 可用用户可以正常登录。
- 不可用用户或密码错误时不能进入客户端。
- 刷新客户端后仍能恢复登录状态，除非 refresh token 失效。

### 2. 视频库页面

用户需要可以选择不同视频库、不同 UP 主/创作者。

当前后端支持的视频库：

- Bilibili
- YouTube

第一版直接同时支持 Bilibili 和 YouTube。

TODO：

- 提供平台切换控件。
- 展示当前平台下已经有入库视频的 UP 主/创作者列表。
- 展示 UP 主/创作者名称、视频数量、可播放数量、已清理数量、最新上传时间。
- 点击某个 UP 主/创作者进入其视频列表。
- 对空列表、加载失败、网络不可用做清晰提示。

相关后端接口：

- `GET /api/v1/admin/bilibili/stored/ups`
- `GET /api/v1/admin/ytb/stored/creators`

验收标准：

- 普通用户登录后可以看到已有视频库数据。
- 管理员功能不会出现在该页面。

### 3. UP 主/创作者视频列表页面

用户点击某个 UP 主/创作者后，应列出其全部视频供选择。

TODO：

- 展示视频列表，默认按后端返回顺序显示。
- 展示视频标题、封面、上传时间、下载时间、平台视频 ID、存储状态。
- 明确区分 `stored` 和 `deleted` 视频。
- `stored` 视频可点击播放。
- `deleted` 视频不可播放，并显示“已清理”或同等状态。
- 支持把 `stored` 视频加入用户创建的本地播放列表。
- 支持返回视频库页面。

相关后端接口：

- `GET /api/v1/admin/bilibili/stored/ups/{uid}/videos`
- `GET /api/v1/admin/ytb/stored/creators/{uid}/videos`
- `GET /api/v1/admin/bilibili/stored/videos/{vid}/cover`
- `GET /api/v1/admin/ytb/stored/videos/{vid}/cover`

验收标准：

- 用户可以从 UP 主/创作者进入对应视频列表。
- 已清理视频不会误导用户点击播放。
- 封面加载失败时页面仍然可用。

### 4. 播放器页面

用户应该可以在客户端播放视频，并拥有基础播放控制能力。

播放器使用独立页面，不内嵌在视频列表页。

播放器存在两种入口上下文：

- 从 UP 主/创作者视频库打开：播放器侧边播放列表显示该 UP 主/创作者的全部 `stored` 视频。
- 从本地播放列表打开：播放器侧边播放列表显示该本地播放列表中的视频。
- 从喜爱列表打开：播放器侧边播放列表显示喜爱列表中的视频。
- 从历史记录打开：播放器侧边播放列表显示历史记录中的视频。
- 从隐私页面打开：播放器侧边播放列表显示隐私页面允许查看的视频。

TODO：

- 播放当前选择的视频。
- 根据入口上下文显示正确的播放列表。
- 支持在播放列表中切换视频。
- 支持选择播放倍速。
- 支持当前视频循环播放。
- 支持按照列表顺序播放。
- 当前视频播放结束后，根据播放模式决定是否循环或播放下一个。
- 展示当前视频标题、平台、UP 主/创作者、上传时间。
- 支持把当前视频标记为喜爱或取消喜爱。
- 支持把当前视频加入播放列表。
- 播放不可用时显示错误状态。
- 播放普通视频时按用户配置写入观看历史。
- 播放隐私视频时不写入观看历史。

相关后端接口：

- `GET /api/v1/admin/bilibili/stored/videos/{vid}/play?access_token=<jwt>`
- `GET /api/v1/admin/ytb/stored/videos/{vid}/play?access_token=<jwt>`

验收标准：

- `stored` 视频可以正常播放。
- 播放器支持倍速设置。
- 播放器支持单视频循环。
- 播放器支持列表顺序播放。
- 播放列表中切换视频时状态正确更新。

### 5. 本地播放列表

用户可以在客户端内创建和维护自己的播放列表。

播放列表数据使用客户端本地 SQLite 保存，不依赖后端新增接口。

TODO：

- 提供播放列表入口。
- 支持创建播放列表。
- 支持重命名播放列表。
- 支持删除播放列表。
- 删除播放列表前需要二次确认，避免误删。
- 支持把视频加入某个播放列表。
- 同一个视频不允许在同一个播放列表中重复出现。
- 支持从播放列表中移除视频。
- 支持通过拖拽调整播放列表中视频顺序。
- 播放列表默认使用列表内某个视频的封面作为封面。
- 用户可以为播放列表上传自定义封面。
- 第一版自定义封面只支持上传并直接使用，不提供裁剪编辑器。
- 支持从播放列表打开播放器。
- 播放列表条目需要保存足够的视频引用信息，以便后续重新从后端播放该视频。
- 当播放列表中的视频后端状态变为 `deleted` 或播放失败时，客户端应显示不可播放状态，而不是静默失败。

特殊播放列表：

- `喜爱` 是系统内置播放列表，用于记录用户喜爱的视频。
- `喜爱` 不能被删除。
- 用户可以把任意 `stored` 视频加入或移出 `喜爱`。
- `喜爱` 的表现应类似音乐播放器中的喜欢/收藏列表。

本地 SQLite 数据模型草案：

- `playlists`
  - `id`
  - `name`
  - `type`
  - `cover_video_platform`
  - `cover_video_vid`
  - `custom_cover_path`
  - `created_at`
  - `updated_at`
- `playlist_items`
  - `id`
  - `playlist_id`
  - `platform`
  - `video_vid`
  - `creator_id`
  - `title`
  - `cover_key`
  - `sort_order`
  - `created_at`

说明：

- `platform` 使用后端平台键：`bilibili` 或 `ytb`。
- `video_vid` 使用后端视频库内的系统视频 ID。
- `creator_id` 对 Bilibili 是 `bilibili_uid`，对 YouTube 是 `ytb_uid`。
- `title` 等字段用于本地列表快速展示，实际播放仍以当前后端接口为准。
- `playlists.type` 建议支持 `normal` 和 `favorites`。
- `playlist_items` 应对 `(playlist_id, platform, video_vid)` 建唯一约束，防止重复加入。
- `custom_cover_path` 指向客户端本地保存的用户上传封面文件。

验收标准：

- 用户可以创建多个播放列表。
- 用户删除播放列表前会看到二次确认。
- 同一个视频可以加入不同播放列表。
- 同一个视频不能重复加入同一个播放列表。
- 播放列表中的视频可以排序和移除。
- 用户可以通过拖拽调整播放列表顺序。
- 播放列表有默认封面，用户也可以上传自定义封面。
- 自定义封面上传后直接使用原图。
- 从播放列表打开播放器时，播放器列表显示当前播放列表。
- `喜爱` 列表存在且不能删除。

### 6. 观看历史

客户端需要记录用户观看过的视频。

观看历史数据使用客户端本地 SQLite 保存，不依赖后端新增接口。

TODO：

- 提供观看历史页面。
- 播放普通视频时记录观看历史。
- 同一个视频多次观看时更新最近观看时间、观看次数和最后播放位置。
- 用户可以配置历史记录保留天数。
- 用户可以关闭历史记录功能。
- 用户可以手动清空观看历史。
- 隐私页面中的视频播放不写入观看历史。
- 命中隐私规则的 UP 主/创作者或视频不写入观看历史。

本地 SQLite 数据模型草案：

- `watch_history`
  - `id`
  - `platform`
  - `video_vid`
  - `creator_id`
  - `title`
  - `last_watched_at`
  - `watch_count`
  - `last_position_seconds`
  - `created_at`
  - `updated_at`
- `app_settings`
  - `key`
  - `value`

建议设置：

- `history_enabled`：是否启用观看历史。
- `history_retention_days`：历史记录保留天数，默认 `30` 天。

验收标准：

- 用户可以看到最近观看的视频。
- 用户可以设置历史记录保留天数，默认值为 `30` 天。
- 用户可以关闭历史记录功能。
- 关闭后不再写入新历史。
- 隐私视频不会出现在历史记录中。

### 6.1 错误日志与开发者模式

客户端需要记录关键错误日志，用于排查播放器、API、本地存储和页面渲染问题。

按当前 `AGENTS.md` 约束，错误日志第一版由 `frontend/src/lib/local.ts` 使用前端本地持久化保存，不写入后端，不新增 Wails Go Export 方法。

后续如需要把错误日志迁移到 SQLite，应先等待 Wails/后端侧提供明确日志 binding，再由前端替换 `localApi` 内部实现。

TODO：

- 设置页新增开发者模式开关，默认关闭。
- 设置页新增错误日志保留天数，默认 `3` 天。
- 开发者模式关闭时隐藏日志页面入口。
- 开发者模式开启时显示日志页面入口。
- 提供日志页面，默认按时间倒序显示错误日志。
- 播放器播放失败时，详细技术信息写入错误日志。
- 播放器普通 UI 只显示“当前视频格式暂不支持播放”之类的简洁提示。
- 页面级 ErrorBoundary、API 错误、本地 Wails 调用错误后续可逐步接入日志写入。
- 日志按保留天数自动清理。
- 当前进展：已实现设置页开发者模式和日志保留天数；开发者模式关闭时导航隐藏日志入口；日志页按时间倒序展示、支持清空；播放器媒体错误会写入带脱敏播放 URL 和 probe 响应信息的日志；普通播放器 UI 不再显示技术细节。

错误日志字段草案：

- `id`
- `created_at`
- `source`
- `level`
- `message`
- `details_json`
- `platform`
- `video_vid`
- `profile`

说明：

- `source` 可使用 `player`、`api`、`local-store`、`error-boundary` 等。
- `level` 第一版可支持 `error`，后续再扩展 `warning`、`info`。
- `details_json` 存储技术细节，不直接展示在普通 UI 中。
- 日志页面属于开发者功能，必须由开发者模式控制可见性。

### 7. 隐私页面

用户可以把某个 UP 主/创作者或单个视频加入隐私页面。

隐私页面需要 PIN 密码保护，输入正确 PIN 后才能查看。

隐私规则和 PIN 使用客户端本地 SQLite 保存，不依赖后端新增接口。

TODO：

- 提供隐私页面入口。
- 首次进入隐私页面时要求设置 PIN。
- 再次进入隐私页面时要求输入 PIN。
- 支持修改 PIN。
- 支持把某个 UP 主/创作者加入隐私区。
- 支持把某个 UP 主/创作者的单个视频加入隐私区。
- 支持从隐私区移除 UP 主/创作者或视频。
- 隐私页面播放视频时不写入观看历史。
- 命中隐私规则的 UP 主/创作者或视频在普通视频库中完全隐藏，就像不存在一样。
- 用户输入正确 PIN 进入隐私空间后，隐私内容按 UP 主/创作者独立分组展示。
- 当前版本不提供 PIN 重置功能。

本地 SQLite 数据模型草案：

- `privacy_rules`
  - `id`
  - `type`
  - `platform`
  - `creator_id`
  - `video_vid`
  - `created_at`
- `secure_settings`
  - `key`
  - `value`

说明：

- `privacy_rules.type` 建议支持 `creator` 和 `video`。
- `type=creator` 时，表示该 UP 主/创作者全部视频属于隐私区。
- `type=video` 时，只表示指定视频属于隐私区。
- PIN 不保存明文，应保存加盐哈希。
- 隐私区不是后端权限系统，只是客户端本地隐藏和访问控制。
- 如果用户忘记 PIN，当前版本不提供重置或找回能力。

验收标准：

- 未设置 PIN 时，用户进入隐私页面需要先设置 PIN。
- 已设置 PIN 后，用户必须输入正确 PIN 才能查看隐私页面。
- 加入隐私区的视频不会写入观看历史。
- 用户可以管理隐私 UP 主/创作者和隐私视频。
- 隐私 UP 主/创作者和隐私视频不会出现在普通视频库、普通 UP 主/创作者视频列表、普通播放上下文中。
- 隐私空间内按 UP 主/创作者分组展示隐私视频。

### 8. 登出

用户可以退出当前账号。

TODO：

- 提供登出入口。
- 调用后端登出接口。
- 清理本地登录状态。
- 登出后回到登录页面。

相关后端接口：

- `POST /api/v1/auth/logout`

验收标准：

- 登出后不能继续访问视频库。
- 重新登录后可以恢复正常使用。

## 推荐页面结构

初步建议：

- `/login`：登录页。
- `/library`：视频库页，选择平台和 UP 主/创作者。
- `/library/:platform/:creatorId`：UP 主/创作者视频列表页。
- `/playlists`：本地播放列表管理页。
- `/playlists/:playlistId`：本地播放列表详情页。
- `/favorites`：喜爱列表。
- `/history`：观看历史。
- `/privacy`：隐私页面。
- `/player/library/:platform/:creatorId/:videoId`：从 UP 主/创作者视频库进入的播放器页。
- `/player/playlist/:playlistId/:videoId`：从本地播放列表进入的播放器页。
- `/player/favorites/:videoId`：从喜爱列表进入的播放器页。
- `/player/history/:videoId`：从观看历史进入的播放器页。
- `/player/privacy/:videoId`：从隐私页面进入的播放器页。

如果后续更偏向桌面应用体验，也可以改成单页布局：

- 左侧：平台和 UP 主/创作者列表。
- 中间：视频列表。
- 独立播放器页面：视频播放、播放控制、当前播放上下文列表。

## 播放模式初稿

倍速选项固定为：

- `0.5x`
- `0.75x`
- `1x`
- `1.25x`
- `1.5x`
- `2x`

播放器至少支持以下模式：

- `single`：只播放当前视频，播完停止。
- `single-loop`：当前视频循环播放。
- `playlist`：按播放列表顺序播放，播完最后一个后停止。

可选扩展：

- `playlist-loop`：列表循环播放。
- `shuffle`：随机播放。

## 第一版实现优先级

### P0

- 项目脚手架。
- 登录/登出。
- 后端地址配置。
- 登录状态恢复。
- 同时支持 Bilibili 和 YouTube 平台切换。
- UP 主/创作者列表。
- 视频列表。
- 基础播放器。

### P1

- 倍速选择。
- 单视频循环。
- 列表顺序播放。
- 播放列表 UI。
- 本地 SQLite 播放列表创建、编辑、删除。
- 视频加入播放列表。
- 播放列表顺序调整。
- 喜爱列表。
- 观看历史页面。
- 观看历史保留天数配置。
- 隐私页面和 PIN。
- 错误、空状态、加载状态优化。

### P2

- 搜索视频。
- 按标题、上传时间、下载时间筛选或排序。
- 记住上次选择的平台/UP 主。
- 记住播放倍速。
- 记住播放模式。
- 记住播放进度。
- 播放列表自定义封面管理优化。
- 播放列表封面裁剪功能。

## 待确认问题

暂无。
