# YouTube API

除视频库只读接口外，所有接口都需要管理员鉴权。平台内部命名使用 `ytb`，数据库表使用 `ytb_*`。

视频库只读接口允许任意可用的登录用户访问，包括 `people` 和 `admin`：

- `GET /api/v1/admin/ytb/stored/creators`
- `GET /api/v1/admin/ytb/stored/creators/{uid}/videos`
- `GET /api/v1/admin/ytb/stored/videos/{vid}/cover`
- `GET /api/v1/admin/ytb/stored/videos/{vid}/play`
- `GET /api/v1/admin/ytb/stored/videos/{vid}/profiles`

视频重载接口仍仅允许管理员访问。

## 本次变更

- 视频记录新增媒体信息字段：`video_codec`、`audio_codec`、`container_format`、`duration_seconds`、`bit_rate`、`width`、`height`。
- 视频记录新增转码字段：`transcode_status`、`transcode_profile`、`transcode_error`、`transcode_time`、`available_video_profiles`、`current_video_profile`。
- 播放接口新增 `profile` 查询参数，用于播放指定编码版本。
- 新增 profile 查询、默认 profile 设置和手动转码接口；转码策略与任务接口记录在 `docs/API/transcoding.md`。

## yt-dlp 请求队列

YouTube 使用平台键 `ytb` 访问请求队列接口。抓取、下载、重载和 watcher 自动检查等 yt-dlp 请求会经过平台请求控制层；进入队列的请求会等待 Cookie 冷却，或由管理员手动放行。

watcher 自动检查和自动下载使用队列模式。自动检查触发的抓取与下载请求会进入 yt-dlp 请求队列，等待 Cookie 冷却或由管理员手动放行。
watcher 自动下载产生的下载请求会在队列来源中标记为“自动下载任务”。yt-dlp 命令执行失败会写入失败请求记录，管理员可通过 `docs/API/ytdlp-failed-requests.md` 中的接口查看、重做或删除。

- `GET /api/v1/admin/platforms/ytb/request-queue`：查看 `ytb` 请求队列和近期历史。
- `DELETE /api/v1/admin/platforms/ytb/request-queue/{id}`：取消尚未放行的请求。
- `POST /api/v1/admin/platforms/ytb/request-queue/{id}/release`：手动放行尚未放行的请求。
- `GET /api/v1/admin/platforms/ytb/request-interval`：查看每个 Cookie 的冷却时间。
- `PUT /api/v1/admin/platforms/ytb/request-interval`：设置每个 Cookie 的冷却时间。

手动放行会跳过 Cookie 冷却等待，但仍会从 `ytb` Cookie 池中选择 `last_used_time` 最早的 Cookie，并更新该 Cookie 的 `last_used_time`。如果平台没有配置 Cookie，请求会按无 Cookie 模式放行。

## GET /api/v1/admin/ytb/creator/info

通过 yt-dlp 抓取 YouTube 频道最近视频信息，最多 `10` 条。客户端可以通过 `use_queue` 选择是否进入 yt-dlp 请求队列；未进入队列时不受平台请求冷却间隔阻塞。如果配置了 Cookie，系统仍会选择最久未使用的 Cookie 并更新其 `last_used_time`。

该接口只抓取频道视频列表，不会逐个请求视频详情页，以降低触发 YouTube bot 校验的概率。下载视频时才会通过单视频 URL 获取完整 info json。

请求参数：

- `uid`：YouTube 频道标识。支持频道 ID（如 `UC...`）、`@handle`、handle 文本、`/channel/`、`/user/`、`/c/` 形式频道主页 URL。
- `latest_count`：抓取数量，默认 `3`，最大 `10`。
- `use_queue`：是否进入 yt-dlp 请求队列，默认 `false`。

## GET /api/v1/admin/ytb/creator/info/stream

流式抓取 YouTube 频道最近视频信息。参数同普通抓取接口。

响应为 `application/x-ndjson`，每行一个事件：

```json
{"type":"started","message":"开始抓取 YouTube 创作者信息"}
{"type":"done","message":"抓取信息完成","data":{"creator":{}}}
```

失败事件：

```json
{"type":"error","message":"invalid input"}
```

如果返回 YouTube 登录态或 bot 校验错误，通常表示 `ytb` 平台 Cookie 已过期、不是 Netscape txt 格式、导出时未包含 YouTube 登录 Cookie，或该账号/IP 已被 YouTube 要求重新验证。

## POST /api/v1/admin/ytb/creator/downloads/latest

下载 YouTube 频道最新视频，最多 `5` 条。系统先通过 yt-dlp 抓取频道视频列表，再用 yt-dlp 下载单视频。已存在于 `ytb_spider_video.ytb_vid` 的视频会跳过，并尝试回填元数据。

请求：

```json
{
  "uid": "@youtube",
  "latest_count": 3,
  "use_queue": true
}
```

- `use_queue`：是否进入 yt-dlp 请求队列，默认 `true`。

## POST /api/v1/admin/ytb/creator/downloads/latest/stream

流式下载 YouTube 频道最新视频。请求体同普通下载接口。

响应为 `application/x-ndjson`，完成事件中的 `data.result` 与普通下载接口一致。

下载成功后会写入 `ytb_spider_video`：

- `vid`：系统雪花 ID。
- `upload_time`：平台实际上传时间。
- `belong_human`：来源频道名。
- `ytb_uid`：频道标识。
- `ytb_vid`：YouTube 视频 ID，通常为 11 位字符串。
- `title`：视频标题。
- `description`：视频描述。
- `cover_path`：本地封面路径。
- `video_path`：本地视频路径。
- `download_time`：系统下载完成时间。
- `storage_status`：`stored` 或 `deleted`。
- `available_video_profiles`：JSON 字符串，记录该视频可播放的编码版本。
- `current_video_profile`：默认播放版本。
- `transcode_status`：最近一次转码状态，可能为 `none`、`pending`、`running`、`success`、`failed`。

## GET /api/v1/admin/ytb/stored/creators

列出所有已经有视频记录的 YouTube 频道。数据来源为 `ytb_spider_video` 去重统计。

权限：任意可用登录用户。

## GET /api/v1/admin/ytb/stored/creators/{uid}/videos

列出某个 YouTube 频道所有已入库视频，包含已被存储清理删除的视频。

权限：任意可用登录用户。

## GET /api/v1/admin/ytb/stored/videos/{vid}/play

播放本地 YouTube 视频文件。权限：任意可用登录用户。接口支持 `Authorization` 请求头，也支持浏览器 video 标签使用 `?access_token=<jwt-token>`。

只有 `storage_status=stored` 且路径属于系统视频目录的视频可以播放。

查询参数：

- `profile`：可选。指定单文件播放版本，例如 `original`、`h264-mp4`、`h265-mp4`。不传时使用 `current_video_profile`。

2026-06 HLS 更新：`h264-hls`、`h265-hls` 应通过 HLS manifest 接口播放，不建议直接使用 `/play`。

## GET /api/v1/admin/ytb/stored/videos/{vid}/profiles

查看视频可用播放版本。

权限：任意可用登录用户。

响应结构见 `docs/API/transcoding.md`。

2026-06 HLS 更新：profile 响应新增 `kind`、`segment_dir`、`segment_count`。`kind=file` 走 `/play`，`kind=hls` 走 HLS manifest 和 segment 接口。

## GET /api/v1/admin/ytb/stored/videos/{vid}/hls/{profile}/playlist.m3u8

获取 HLS manifest。

权限：任意可用登录用户。支持 `Authorization` 请求头，也支持浏览器播放器使用 `?access_token=<jwt-token>`。

路径参数：

- `profile`：必须是 `h264-hls` 或 `h265-hls`。

成功响应为 `application/vnd.apple.mpegurl` 文本。服务端会把 manifest 中的本地相对分片路径改写为受鉴权保护的 `/segments/{name}` API URL。

## GET /api/v1/admin/ytb/stored/videos/{vid}/hls/{profile}/segments/{name}

获取 HLS MPEG-TS 分片。

权限：任意可用登录用户。鉴权方式同 HLS manifest。

路径参数：

- `name`：只允许单个 `.ts` 文件名，例如 `segment_00000.ts`。

成功响应为 `video/mp2t` 文件流。

## PUT /api/v1/admin/ytb/stored/videos/{vid}/profiles/current

设置视频默认播放版本。

权限：仅管理员。

请求：

```json
{
  "profile": "h265-mp4"
}
```

## POST /api/v1/admin/ytb/stored/videos/{vid}/transcode

手动转码一个已存储视频。

权限：仅管理员。

请求：

```json
{
  "target_profile": "h264-mp4"
}
```

响应包含 `job` 和更新后的视频记录。详细字段见 `docs/API/transcoding.md`。

2026-06 HLS 更新：`target_profile` 也支持 `h264-hls`、`h265-hls`。

## GET /api/v1/admin/ytb/stored/videos/{vid}/cover

显示本地 YouTube 视频封面。只有 `storage_status=stored` 且路径属于系统视频目录的封面可以显示。

权限：任意可用登录用户。

## POST /api/v1/admin/ytb/stored/videos/{vid}/reload

重新下载或重载某个 YouTube 视频。系统复用原 `vid` 和原存储位置，不重新分配平台内记录。重载成功后会重置旧转码 profile 摘要，并按当前转码策略重新 probe/转码。

权限：仅管理员。

## GET /api/v1/admin/ytb/monitors

列出 YouTube 频道监控。

响应中的 `last_request_time` 表示该 watcher 上次实际放行给 yt-dlp 的请求时间，未请求过时为空。系统重启恢复 watcher 时会读取该字段；如果距离该字段的时间小于 `interval_seconds`，会等待剩余时间后再请求。

## POST /api/v1/admin/ytb/creator/monitor

添加 YouTube 频道监控。监控每次只检查最新 1 条视频，按 `ytb_vid` 判断是否已下载。

请求：

```json
{
  "uid": "@youtube",
  "interval_seconds": 1800,
  "use_queue": true
}
```

- `use_queue`：添加监控前抓取频道信息时是否进入 yt-dlp 请求队列，默认 `true`。

## POST /api/v1/admin/ytb/creator/monitor/stream

流式添加 YouTube 频道监控。请求体同普通添加监控接口。

响应为 `application/x-ndjson`，完成事件中的 `data.monitor` 与普通添加监控接口一致。

## PATCH /api/v1/admin/ytb/creators/{uid}/monitor

修改 YouTube 频道监控间隔。

请求：

```json
{
  "interval_seconds": 1800
}
```

## DELETE /api/v1/admin/ytb/creators/{uid}/monitor

删除 YouTube 频道监控。
