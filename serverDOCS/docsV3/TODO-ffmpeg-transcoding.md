# TODO: ffprobe/ffmpeg 视频编码查询与转码

状态：第一版 MP4 转码已编码实现。第二阶段计划增加 H.264/H.265 + HLS 转码，当前仅记录方案和 TODO，尚未编码。

## 目标

为系统增加基于 `ffprobe` 和 `ffmpeg` 的视频编码查询与转码能力。管理员可以配置下载后是否自动转码、手动触发转码、转码目标格式、是否删除原始视频，以及 ffmpeg 转码时使用的线程数量。

## 已知需求

- 使用 `ffprobe` 查询视频编码格式、容器格式、分辨率、时长、码率等元数据。
- 使用 `ffmpeg` 将视频转码到管理员配置的目标格式。
- 管理员可配置目标格式，例如：
  - 不转码
  - `h264-mp4`
  - `h265-mp4`
  - 后续可扩展更多 preset
- 管理员可配置转码完成后是否删除原始视频。
- 删除原始视频只允许发生在转码成功之后；删除后播放路径需要替换到转码后的文件。
- 管理员可配置 ffmpeg 转码时使用的线程数量，使用 `ffmpeg -threads N`，不做 CPU 核心绑定。
- 转码设置需要在 Web 管理页面可查看和修改。
- 管理员可以选择下载完成后自动转码，也可以手动对单个视频发起转码。
- 一个视频可以保留多个编码版本，用户在播放时可以自行切换。
- 第一版转码产物统一使用 MP4 容器；第二阶段新增 HLS profile，产物为 `.m3u8` manifest 和 `.ts` 分片。
- 数据库需要记录某个视频支持的编码格式/转码版本。
- 转码失败需要单独记录日志，并允许管理员重试。
- `h265-mp4` 使用软件编码器 `libx265`。
- 实现时必须同步更新相关文档；文档更新要保留原本结构和格式，并特别标注本次变化。

## 第二阶段：HLS 转码需求

### 已确认方案

- 新增 HLS profile，不替换现有 MP4 profile：
  - `h264-hls`
  - `h265-hls`
- HLS 输出用于 Web 管理页播放。
- HLS 分片使用 MPEG-TS，也就是 `.ts` 分片。
- 不做多码率自适应 HLS，第一版只生成单码率 HLS。
- HLS 产物使用子目录保存分片，避免大量分片散落在视频目录中。
- 如果策略选择转码成功后删除原文件，HLS 转码成功后也应把默认播放切换到 `.m3u8` profile。
- 前端可以新增 `hls.js` 依赖，用于非 Safari 浏览器播放 HLS。
- 采用建议：`h264-hls` 作为 Web 播放推荐 profile；`h265-hls` 作为可选 profile，并在前端播放失败时给出明确提示。

### HLS 文件命名建议

沿用现有 `vid` 目录和文件名前缀，manifest 放在视频目录，分片放在独立子目录：

```text
video/31/318889277755396098_video.h264.m3u8
video/31/318889277755396098_video.h264_hls/
  segment_00000.ts
  segment_00001.ts

video/31/318889277755396098_video.h265.m3u8
video/31/318889277755396098_video.h265_hls/
  segment_00000.ts
  segment_00001.ts
```

### HLS ffmpeg 参数方向

H.264 HLS：

```text
ffmpeg -i input \
  -c:v libx264 \
  -c:a aac \
  -f hls \
  -hls_time 6 \
  -hls_playlist_type vod \
  -hls_segment_filename <segment-dir>/segment_%05d.ts \
  <manifest-path>.m3u8
```

H.265 HLS：

```text
ffmpeg -i input \
  -c:v libx265 \
  -c:a aac \
  -f hls \
  -hls_time 6 \
  -hls_playlist_type vod \
  -hls_segment_filename <segment-dir>/segment_%05d.ts \
  <manifest-path>.m3u8
```

说明：

- 仍使用 `ffmpeg -threads N` 控制线程数。
- HLS 初版不做 fMP4，不做多码率 master playlist。
- H.265 + MPEG-TS HLS 的 Web 兼容性需要在文档和前端提示中明确说明。

### HLS 数据模型建议

现有 `available_video_profiles` 可继续作为 profile 摘要字段，但 HLS profile 需要新增或补充字段：

- `profile`：`h264-hls` 或 `h265-hls`。
- `kind`：建议增加，值为 `file` 或 `hls`。
- `path`：HLS manifest 路径，即 `.m3u8` 文件路径。
- `segment_dir`：HLS 分片目录。
- `segment_count`：分片数量。
- `video_codec`：`h264` 或 `hevc`。
- `audio_codec`：通常为 `aac`。
- `container_format`：建议记录为 `hls`。
- `size_bytes`：manifest 加分片目录的总大小。
- `create_time`：profile 生成时间。

### HLS 播放 API 建议

HLS 不能直接暴露本地文件路径，manifest 中也不能写本地磁盘路径。建议新增专门的 HLS 播放接口：

```text
GET /api/v1/admin/bilibili/stored/videos/{vid}/hls/{profile}/playlist.m3u8
GET /api/v1/admin/bilibili/stored/videos/{vid}/hls/{profile}/segments/{name}

GET /api/v1/admin/ytb/stored/videos/{vid}/hls/{profile}/playlist.m3u8
GET /api/v1/admin/ytb/stored/videos/{vid}/hls/{profile}/segments/{name}
```

接口要求：

- 权限与现有视频播放接口一致，普通可用登录用户可播放。
- 支持 `Authorization` 请求头。
- 支持 `?access_token=<jwt-token>`，便于浏览器播放器请求 manifest 和分片。
- 服务端返回 manifest 时需要把分片引用重写为 API segment URL，避免暴露本地路径。
- segment 名称必须校验，只允许读取对应 `segment_dir` 下的 `.ts` 文件，防止路径穿越。

### HLS 前端播放建议

- MP4 profile 继续使用原生 `<video src="...">`。
- HLS profile：
  - Safari 优先使用原生 HLS。
  - Chrome、Edge、Firefox 使用 `hls.js`。
- 切换 profile 时，根据 `kind=file/hls` 或 profile 后缀决定播放方式。
- H.265 HLS 播放失败时提示浏览器或系统可能不支持 H.265 解码。

### HLS 存储清理建议

需要扩展 `VideoStorage.RemoveVIDArtifacts` 或清理服务，确保删除：

- `*_video.h264.m3u8`
- `*_video.h265.m3u8`
- `*_video.h264_hls/`
- `*_video.h265_hls/`
- HLS 转码临时目录和临时 manifest

重载视频时也必须清理旧 HLS manifest 和分片目录。

### HLS 文档要求

实现 HLS 时需要同步更新：

- `docs/API/transcoding.md`
- `docs/API/bilibili.md`
- `docs/API/ytb.md`
- `docs/components/transcoding.md`
- `docs/components/video-storage.md`
- `docs/components/storage-management.md`
- `docs/TODO-ffmpeg-transcoding.md`

更新方式仍需保留原文档结构，并使用“本次变更”或“HLS 转码相关变更”明确标注。

## 需要确认的问题

- 已下载的历史视频是否需要批量补转码？
- 是否需要保留原视频详细元数据字段，例如 `original_codec`、`transcoded_from_path`？
- 音频是否固定转码，例如 `aac`，还是优先 `copy`？
- 字幕、章节、metadata、封面是否需要保留到转码后文件？
- 存储清理策略是否需要同时清理转码产物和原始产物？
- ffmpeg/ffprobe 路径是否需要支持环境变量和 `config.yaml` 配置，类似 `YTDLP_PATH`？
- HLS 分片时长是否固定为 6 秒，还是需要管理员可配置？
- HLS manifest 中的 segment URL 是否通过 `access_token` 查询参数鉴权，还是为 hls.js 配置 Authorization 请求头？
- HLS 转码任务是否继续沿用当前单进程串行执行策略，还是后续增加独立 worker/队列并发数配置？

## 建议设计

### 配置模型

新增系统设置，保存在 `system_settings`：

- `transcoding_enabled`：是否自动转码。
- `transcoding_target_profile`：目标 profile，例如 `none`、`h264-mp4`、`h265-mp4`。
- `transcoding_delete_original`：转码成功后是否删除原视频。
- `transcoding_ffmpeg_threads`：传给 ffmpeg 的 `-threads` 数量。

新增运行时配置：

- `FFMPEG_PATH`，默认 `ffmpeg`。
- `FFPROBE_PATH`，默认 `ffprobe`。

### 数据库字段

建议给 `bilibili_spider_video` 和 `ytb_spider_video` 增加当前默认播放版本与可用编码版本字段：

- `video_codec`：当前有效视频文件的视频编码，例如 `h264`、`hevc`。
- `audio_codec`：当前有效视频文件的音频编码。
- `container_format`：当前有效视频文件容器，转码产物统一为 `mp4`。
- `duration_seconds`：视频时长。
- `bit_rate`：码率。
- `width`、`height`：分辨率。
- `transcode_status`：`none`、`pending`、`running`、`success`、`failed`。
- `transcode_profile`：最近一次目标 profile。
- `transcode_error`：最近一次失败日志，需脱敏。
- `transcode_time`：最近一次成功转码时间。
- `available_video_profiles`：JSON 字段，记录该视频可播放版本，例如原始版本、`h264-mp4`、`h265-mp4`，每个版本包含 profile、codec、container、path、size、create_time。
- `current_video_profile`：当前默认播放 profile。

建议同时新增 `video_transcode_jobs` 或 `video_transcode_records` 表，记录多次转码任务、失败日志和重试次数。视频表只保存当前默认播放版本和可用版本摘要。

### 文件命名规则

基于现有视频文件路径，在扩展名前追加 profile 标识：

```text
318889277755396098_video.mp4
318889277755396098_video.h264.mp4
318889277755396098_video.h265.mp4
```

即使原始文件不是 MP4，转码产物也统一生成 MP4 扩展名，例如 `318889277755396098_video.h264.mp4`。

### 组件划分

新增组件：

- `internal/media` 或 `internal/transcoder`
  - `FFProbe`：封装 ffprobe 查询。
  - `FFmpegTranscoder`：封装 ffmpeg 转码。
  - `TranscodeProfile`：集中定义 profile 到 ffmpeg 参数的映射。

新增 Service：

- `TranscodeService`
  - 读取/保存管理员转码策略。
  - 查询视频编码信息。
  - 对单个视频发起转码。
  - 下载完成后按策略自动转码。
  - 转码完成后更新视频记录。
  - 转码失败后记录错误。
  - 管理可用编码版本并切换当前播放版本。

Handler 保持轻量，只负责参数解析和调用 Service。

### API 草案

```text
GET /api/v1/admin/transcoding/policy
PUT /api/v1/admin/transcoding/policy
POST /api/v1/admin/transcoding/probe
POST /api/v1/admin/bilibili/stored/videos/{vid}/transcode
POST /api/v1/admin/ytb/stored/videos/{vid}/transcode
GET /api/v1/admin/bilibili/stored/videos/{vid}/profiles
PUT /api/v1/admin/bilibili/stored/videos/{vid}/profiles/current
GET /api/v1/admin/ytb/stored/videos/{vid}/profiles
PUT /api/v1/admin/ytb/stored/videos/{vid}/profiles/current
GET /api/v1/admin/transcoding/jobs
POST /api/v1/admin/transcoding/jobs/{id}/retry
DELETE /api/v1/admin/transcoding/jobs/{id}
```

策略请求示例：

```json
{
  "enabled": true,
  "target_profile": "h264-mp4",
  "delete_original": false,
  "ffmpeg_threads": 4
}
```

### Web 管理页面

建议在“安全设置”或新增“媒体处理”页面增加：

- 转码策略表单：
  - 是否启用自动转码。
  - 目标格式选择：不转码 / H.264 MP4 / H.265 MP4。
  - 转码成功后删除原视频开关。
  - ffmpeg `-threads` 数值输入。
- 转码任务列表：
  - 视频平台、视频 ID、标题、目标 profile、状态、开始时间、结束时间、错误日志。
  - 支持重试失败任务。
- 视频库中展示当前 codec/container/transcode status。
- 视频播放页支持切换可用编码版本，切换后播放接口使用对应版本的路径。

## 实施 TODO

1. [x] 查阅 ffmpeg/ffprobe 最新官方文档，确认参数：
   - `ffprobe -v error -print_format json -show_format -show_streams`
   - `ffmpeg -threads`
   - H.264/H.265 软件编码参数
   - metadata/章节/封面保留参数
2. [x] 新增 `FFMPEG_PATH`、`FFPROBE_PATH` 配置和 `config.yaml` 支持。
3. [x] 新增 ffprobe 封装组件：
   - 输入必须是系统已知视频路径。
   - 禁止客户端传任意本地路径。
   - 返回结构化媒体信息。
4. [x] 新增 ffmpeg 转码组件：
   - profile 参数白名单。
   - 输出路径必须在 `VIDEO_STORAGE_ROOT` 内。
   - 使用临时输出文件，成功后再原子替换/更新数据库。
   - stderr 脱敏后返回。
5. [x] 设计并执行 migration：
   - 增加视频媒体信息字段。
   - 增加转码状态字段。
   - 增加可用编码版本字段。
   - 新增 `video_transcode_jobs` 或 `video_transcode_records`。
6. [x] 新增 `TranscodeService`：
   - 保存/读取转码策略。
   - probe 并回写视频媒体信息。
   - 执行单视频转码。
   - 下载完成后根据策略自动转码。
   - 成功后增加可用编码版本。
   - 成功且策略要求删除原文件时删除原文件，并把当前播放路径切换到转码后文件。
   - 失败后保留原视频并记录错误。
   - 支持管理员重试失败任务。
7. [x] 接入 Bilibili 和 YouTube 下载流程：
   - 新视频下载成功后 probe。
   - 如果自动转码策略启用，自动创建转码任务。
   - 转码失败不能把原视频标记为 deleted。
8. [x] 更新播放/封面逻辑：
   - 默认播放接口使用当前有效 `video_path`。
   - 增加按 profile 播放的能力，用户可选择编码版本。
   - 确认删除原视频后不会影响封面路径。
9. [x] 更新存储清理：
   - 清理同一 `vid` 的原始文件、转码文件、临时文件。
   - 确保不会删除 `VIDEO_STORAGE_ROOT` 外文件。
10. [x] 新增 API 文档：
    - `docs/API/transcoding.md`
11. [x] 新增组件文档：
    - `docs/components/transcoding.md`
12. [x] 更新相关既有文档：
    - 保留原有文档结构和格式，不做无关重写。
    - 在相关章节增加“本次变更”或“转码相关变更”小节，明确标注新增字段、新增接口、行为变化和兼容性影响。
    - 需要更新的既有文档至少包括：
      - `docs/components/video-storage.md`
      - `docs/components/storage-management.md`
      - `docs/components/bilibili-ytdlp.md`
      - `docs/components/ytb-ytdlp.md`
      - `docs/API/bilibili.md`
      - `docs/API/ytb.md`
      - `docs/API/storage.md`
13. [x] 更新管理页面：
    - 转码策略表单。
    - 转码任务/错误列表。
    - 视频库 codec/status 展示。
    - 视频播放页支持切换可用编码版本。
14. [x] 补测试：
    - ffprobe JSON 解析。
    - profile 参数生成。
    - 路径安全校验。
    - 转码策略校验。
    - 转码成功/失败状态更新。
    - 删除原视频行为。
    - 多编码版本切换。
15. [x] 完成前验证：
    - `go fmt ./...`
    - `go vet ./...`
    - `go test ./...`
    - `npm run build`

## 初始默认建议

- 默认 `target_profile=none`，不自动转码，避免改变现有下载行为。
- 默认 `delete_original=false`，避免数据丢失。
- 默认 `ffmpeg_threads=0` 表示不显式传 `-threads`，由 ffmpeg 自动决定。
- 不实现 CPU 核心绑定；只支持 `ffmpeg -threads N`。

## 第二阶段 HLS 实施 TODO

1. [x] 查阅 ffmpeg HLS muxer 官方文档，确认 MPEG-TS HLS 参数：
   - `-f hls`
   - `-hls_time`
   - `-hls_playlist_type vod`
   - `-hls_segment_filename`
   - H.264/H.265 与 MPEG-TS HLS 的兼容性提示
   - 参考：FFmpeg Formats Documentation 的 HLS muxer 章节。
2. [x] 扩展 profile 白名单：
   - `h264-hls`
   - `h265-hls`
3. [x] 扩展 profile 参数生成：
   - H.264 HLS 使用 `libx264`。
   - H.265 HLS 使用 `libx265`。
   - 音频转为 `aac`。
   - 分片为 `.ts`。
   - manifest 为 `.m3u8`。
4. [x] 扩展输出路径生成：
   - manifest 路径为 `*_video.h264.m3u8` / `*_video.h265.m3u8`。
   - 分片目录为 `*_video.h264_hls/` / `*_video.h265_hls/`。
   - 使用临时 manifest 和临时分片目录，成功后再切换为正式路径。
5. [x] 扩展 `VideoProfile` 摘要结构：
   - 增加 `kind=file/hls`。
   - 增加 `segment_dir`。
   - 增加 `segment_count`。
   - HLS profile 的 `path` 指向 manifest。
6. [x] 扩展 `TranscodeService`：
   - 识别 HLS profile。
   - 执行 HLS 转码。
   - 统计 manifest 与分片目录总大小。
   - 转码成功后写入 HLS profile。
   - 删除原文件策略开启时，将当前默认播放切换到 HLS profile。
   - 失败时清理临时 manifest 和临时分片目录。
7. [x] 扩展播放路径逻辑：
   - MP4 profile 继续走现有 `play` 接口。
   - HLS profile 使用新增 HLS playlist/segment 接口。
8. [x] 新增 HLS API：
   - Bilibili playlist 接口。
   - Bilibili segment 接口。
   - YouTube playlist 接口。
   - YouTube segment 接口。
   - segment 文件名白名单校验，禁止路径穿越。
9. [x] manifest 重写：
   - ffmpeg 生成的 `.m3u8` 中只保留相对 segment 文件名。
   - API 返回 playlist 时重写为可访问的 segment API URL。
   - 确认浏览器播放器能携带鉴权。
10. [x] 前端新增 `hls.js`：
    - HLS profile 使用 hls.js 播放。
    - Safari 优先原生播放。
    - MP4 profile 保持原逻辑。
    - H.265 HLS 播放失败时给出兼容性提示。
11. [x] 更新视频库和媒体处理页面：
    - profile 下拉显示 HLS 类型。
    - 手动转码按钮或菜单支持 HLS profile。
    - 转码策略支持选择 `h264-hls` / `h265-hls`。
12. [x] 更新存储清理：
    - 删除 HLS manifest。
    - 删除 HLS 分片目录。
    - 删除 HLS 临时目录。
    - 重载视频时清理旧 HLS 产物。
13. [x] 补测试：
    - HLS profile 参数生成。
    - HLS 输出路径生成。
    - HLS segment 文件名校验。
    - manifest 重写。
    - HLS profile 写入和切换。
    - 删除原文件后默认播放切换到 HLS。
    - 存储清理删除 HLS 目录。
14. [x] 更新文档：
    - `docs/API/transcoding.md`
    - `docs/API/bilibili.md`
    - `docs/API/ytb.md`
    - `docs/components/transcoding.md`
    - `docs/components/video-storage.md`
    - `docs/components/storage-management.md`
15. [x] 完成前验证：
    - `go fmt ./...`
    - `go vet ./...`
    - `go test ./...`
    - `npm run build`
