# Bilibili 管理 API

除视频库只读接口外，所有接口都需要超级用户 JWT：

```text
Authorization: Bearer <admin-jwt-token>
```

视频库只读接口允许任意可用的登录用户访问，包括 `people` 和 `admin`：

- `GET /api/v1/admin/bilibili/stored/ups`
- `GET /api/v1/admin/bilibili/stored/ups/{uid}/videos`
- `GET /api/v1/admin/bilibili/stored/videos/{vid}/cover`
- `GET /api/v1/admin/bilibili/stored/videos/{vid}/play`
- `GET /api/v1/admin/bilibili/stored/videos/{vid}/profiles`

视频重载接口仍仅允许超级用户访问。

## 本次变更

- 视频记录新增媒体信息字段：`video_codec`、`audio_codec`、`container_format`、`duration_seconds`、`bit_rate`、`width`、`height`。
- 视频记录新增转码字段：`transcode_status`、`transcode_profile`、`transcode_error`、`transcode_time`、`available_video_profiles`、`current_video_profile`。
- 播放接口新增 `profile` 查询参数，用于播放指定编码版本。
- 新增 profile 查询、默认 profile 设置和手动转码接口；转码策略与任务接口记录在 `docs/API/transcoding.md`。

## PUT /api/v1/admin/platforms/{platform}/cookie

为特定平台新增一条 Cookie。当前支持 `platform=bilibili`。用户应使用 Cookie-Editor 等浏览器插件将 Cookie 导出为 Netscape 格式的 `.txt` 文件，然后通过 multipart 文件上传。服务端不会在响应中返回 Cookie 原文。

请求：

```text
Content-Type: multipart/form-data
file: Cookie-Editor 导出的 txt 文件
```

兼容旧 JSON 请求体：

```json
{
  "cookie": "# Netscape HTTP Cookie File\n.bilibili.com\tTRUE\t/\tFALSE\t1893456000\tSESSDATA\t..."
}
```

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "cookie": {
      "id": "319600000000000000",
      "platform": "bilibili",
      "preview": "# Nets...SSDATA",
      "update_time": "2026-05-31T08:00:00Z",
      "last_used_time": null,
      "configured": true
    }
  }
}
```

## GET /api/v1/admin/platforms/{platform}/cookie

查看平台最近配置的一条 Cookie 元信息。不会返回 Cookie 原文。

响应字段：

- `id`：Cookie 配置记录 ID，JSON 中以字符串返回。
- `platform`：平台名称。
- `preview`：Cookie 原文的前 6 位和后 6 位预览。
- `update_time`：配置时间。
- `last_used_time`：上次被 yt-dlp 请求使用的时间，未使用时为 `null`。
- `configured`：是否已配置。

## GET /api/v1/admin/platforms/{platform}/cookies

列出某个平台的全部 Cookie 配置。服务端只返回预览，不返回 Cookie 原文。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "configured": true,
    "cookies": [
      {
        "id": "319600000000000000",
        "platform": "bilibili",
        "preview": "# Nets...SSDATA",
        "update_time": "2026-05-31T08:00:00Z",
        "last_used_time": "2026-06-01T08:00:00Z",
        "configured": true
      }
    ]
  }
}
```

## DELETE /api/v1/admin/platforms/{platform}/cookie

删除某个平台的全部 Cookie 配置。该接口保留用于兼容旧调用。

## DELETE /api/v1/admin/platforms/{platform}/cookies/{id}

删除某个平台下指定 ID 的 Cookie 配置。

## Cookie 负载均衡

下载、重载和监控等 yt-dlp 请求使用平台请求队列。请求控制层会从该平台 Cookie 列表中选择 `last_used_time` 最早的记录；从未使用过的 Cookie 优先级最高。选中后会立即更新该记录的 `last_used_time`，用于下一次请求的轮换。

如果所有 Cookie 距离上次使用时间都小于 `config.yaml` 中的 `platform_request_intervals.{platform}`，请求会暂缓在队列中，后台 worker 会继续检查并在满足间隔后放行。

“抓取信息”、“下载最新”和“添加监控”支持由客户端选择是否进入请求队列。未进入队列时，请求不会受冷却间隔阻塞；如果配置了 Cookie，系统仍会选择最久未使用的 Cookie，并更新该 Cookie 的 `last_used_time`。

watcher 自动检查和自动下载使用队列模式。自动检查触发的抓取与下载请求会进入 yt-dlp 请求队列，等待 Cookie 冷却或由管理员手动放行。
watcher 自动下载产生的下载请求会在队列来源中标记为“自动下载任务”。yt-dlp 命令执行失败会写入失败请求记录，管理员可通过 `docs/API/ytdlp-failed-requests.md` 中的接口查看、重做或删除。

## GET /api/v1/admin/bilibili/up/{uid}/info

抓取指定 Bilibili UP 主最近视频信息，最多 `10` 条。

请求参数：

- `latest_count`：抓取数量，默认 `3`。
- `use_queue`：是否进入 yt-dlp 请求队列，默认 `false`。

## GET /api/v1/admin/bilibili/up/{uid}/info/stream

流式抓取指定 Bilibili UP 主最近视频信息。参数同普通抓取接口。

响应为 `application/x-ndjson`，每行一个事件：

```json
{"type":"started","message":"开始抓取 Bilibili UP 信息"}
{"type":"done","message":"抓取信息完成","data":{"up":{}}}
```

失败事件：

```json
{"type":"error","message":"invalid input"}
```

## POST /api/v1/admin/bilibili/up/{uid}/downloads/latest

下载指定 UP 主最新视频，最多 `5` 条。

请求：

```json
{
  "latest_count": 3,
  "use_queue": true
}
```

- `use_queue`：是否进入 yt-dlp 请求队列，默认 `true`。

## POST /api/v1/admin/bilibili/up/{uid}/downloads/latest/stream

流式下载指定 UP 主最新视频。请求体同普通下载接口。

响应为 `application/x-ndjson`，完成事件中的 `data.result` 与普通下载接口一致。

## POST /api/v1/admin/bilibili/up/{uid}/monitor

添加 Bilibili UP 主监控。添加时会抓取 UP 主信息并写入 `bilibili_watch_id`。

请求：

```json
{
  "interval_seconds": 1800,
  "use_queue": true
}
```

- `use_queue`：是否进入 yt-dlp 请求队列，默认 `true`。

## POST /api/v1/admin/bilibili/up/{uid}/monitor/stream

流式添加 Bilibili UP 主监控。请求体同普通添加监控接口。

响应为 `application/x-ndjson`，完成事件中的 `data.monitor` 与普通添加监控接口一致。

## GET /api/v1/admin/platforms/{platform}/request-queue

查看某个平台的 yt-dlp 请求队列和近期请求历史。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "items": [
      {
        "id": "319600000000000000",
        "platform": "bilibili",
        "label": "yt-dlp request",
        "source": "Bilibili watch 自动检查 UP 123456",
        "status": "waiting",
        "enqueued_at": "2026-06-02T08:00:00Z",
        "not_before": "2026-06-02T08:01:00Z",
        "message": "所有 Cookie 都在冷却中，预计 2026-06-02T08:01:00Z 后可重试"
      }
    ]
  }
}
```

状态说明：

- `pending`：已入队，等待检查。
- `waiting`：所有 Cookie 都未满足请求间隔，等待下一轮检查。
- `dispatched`：已分配 Cookie，yt-dlp 请求已放行。
- `canceled`：管理员取消或请求上下文取消。
- `failed`：队列放行前发生错误。

## DELETE /api/v1/admin/platforms/{platform}/request-queue/{id}

取消某个平台下尚未放行的请求。只能取消 `pending` 或 `waiting` 状态的请求。

## POST /api/v1/admin/platforms/{platform}/request-queue/{id}/release

管理员手动放行某个平台下尚未放行的请求。只能放行 `pending` 或 `waiting` 状态的请求。

手动放行会跳过 Cookie 冷却等待，但仍会从该平台 Cookie 池中选择 `last_used_time` 最早的 Cookie，并更新该 Cookie 的 `last_used_time`。如果平台没有配置 Cookie，请求会按无 Cookie 模式放行。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {}
}
```

## GET /api/v1/admin/platforms/{platform}/request-interval

查看某个平台的 yt-dlp 请求间隔。该间隔是每个 Cookie 的冷却时间。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "interval": {
      "platform": "bilibili",
      "interval_seconds": 60
    }
  }
}
```

## PUT /api/v1/admin/platforms/{platform}/request-interval

设置某个平台的 yt-dlp 请求间隔。保存后会立即触发队列重新检查，并持久化到 `system_settings`。

请求体：

```json
{
  "interval_seconds": 60
}
```

## GET /api/v1/admin/bilibili/up/{uid}/info

通过 yt-dlp 抓取指定 Bilibili UP 主信息和最近视频摘要。接口会先抓取 UP 主最近 BVID 列表，再逐个抓取单视频详情，因此 `title` 和 `upload_time` 来自 Bilibili 视频页面实际元数据。

查询参数：

- `latest_count`：返回最近几个视频，默认 `3`，最大 `10`。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "up": {
      "uid": "123456",
      "name": "UP主昵称",
      "description": "UP主介绍",
      "url": "https://space.bilibili.com/123456/video",
      "videos": [
        {
          "id": "BVxxxx",
          "url": "https://www.bilibili.com/video/BVxxxx",
          "title": "视频标题",
          "description": "视频描述",
          "uploader": "UP主昵称",
          "uploader_id": "123456",
          "upload_time": "2026-05-31T08:00:00Z"
        }
      ]
    }
  }
}
```

## POST /api/v1/admin/bilibili/up/{uid}/downloads/latest

通过 yt-dlp 下载指定 UP 主最新 `latest_count` 个视频，最大 `5`。已存在于 `bilibili_spider_video.bilibili_vid` 的视频会跳过，但会用本次抓到的真实标题、上传时间、UP 主昵称回填元数据。

请求体：

```json
{
  "latest_count": 3
}
```

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "result": {
      "downloaded": [],
      "skipped": ["BVxxxx"]
    }
  }
}
```

下载成功后会写入 `bilibili_spider_video`：

- `vid`：平台生成的雪花 ID，JSON 中以字符串返回，避免前端精度丢失。
- `upload_time`：Bilibili 平台实际视频上传时间；如果 yt-dlp 没有返回该字段，服务不会写入该视频。
- `belong_human`：来源 UP 主昵称。
- `bilibili_uid`：来源 UP 主 UID。
- `bilibili_vid`：Bilibili 视频 ID。
- `title`：视频标题。
- `description`：视频描述。
- `cover_path`：本地封面路径。
- `video_path`：本地视频路径。
- `storage_status`：视频本地存储状态，`stored` 表示视频和封面仍在 `/video` 中，`deleted` 表示本地文件已被存储清理删除但数据库记录仍保留。
- `available_video_profiles`：JSON 字符串，记录该视频可播放的编码版本。
- `current_video_profile`：默认播放版本。
- `transcode_status`：最近一次转码状态，可能为 `none`、`pending`、`running`、`success`、`failed`。

## GET /api/v1/admin/bilibili/stored/ups

列出所有已经有视频存储在系统中的 Bilibili UP 主。数据来源为 `bilibili_spider_video`，没有已存储视频的 UP 主不会出现在列表中。

权限：任意可用登录用户。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "ups": [
      {
        "bilibili_uid": "123456",
        "user_name": "UP主昵称",
        "video_count": 12,
        "stored_video_count": 10,
        "deleted_video_count": 2,
        "latest_upload_time": "2026-05-31T08:00:00Z"
      }
    ]
  }
}
```

字段说明：

- `bilibili_uid`：来源 UP 主 UID。
- `user_name`：来源 UP 主昵称，来自已存储视频的 `belong_human`。
- `video_count`：该 UP 主在 `bilibili_spider_video` 中的视频记录总数，包含仍在存储库中的视频和已被清理的视频。
- `stored_video_count`：本地文件仍在视频存储库中的视频数量。
- `deleted_video_count`：本地文件已被清理的视频数量。
- `latest_upload_time`：该 UP 主已存储视频中最新的平台上传时间。

## GET /api/v1/admin/bilibili/stored/ups/{uid}/videos

列出某个 UP 主所有已经被存储在系统中的视频信息，按 `upload_time desc` 排序。

权限：任意可用登录用户。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "videos": [
      {
        "vid": "319687372792926208",
        "upload_time": "2026-05-31T08:00:00Z",
        "belong_human": "UP主昵称",
        "bilibili_uid": "123456",
        "bilibili_vid": "BVxxxx",
        "title": "视频标题",
        "description": "视频描述",
        "cover_path": "/absolute/path/video/31/319687372792926208_cover.jpg",
        "video_path": "/absolute/path/video/31/319687372792926208_video.mp4",
        "download_time": "2026-06-01T08:00:00Z",
        "storage_status": "stored",
        "video_codec": "h264",
        "audio_codec": "aac",
        "container_format": "mov",
        "duration_seconds": 120,
        "bit_rate": 3500000,
        "width": 1920,
        "height": 1080,
        "transcode_status": "success",
        "transcode_profile": "h264-mp4",
        "transcode_error": "",
        "available_video_profiles": "[{\"profile\":\"original\"},{\"profile\":\"h264-mp4\"}]",
        "current_video_profile": "h264-mp4"
      }
    ]
  }
}
```

## GET /api/v1/admin/bilibili/stored/videos/{vid}/play

播放系统中已经存储的视频。服务端会先通过 `vid` 查询 `bilibili_spider_video.video_path`，确认该记录 `storage_status=stored` 且路径属于系统视频存储目录，然后返回本地视频文件流。

查询参数：

- `profile`：可选。指定单文件播放版本，例如 `original`、`h264-mp4`、`h265-mp4`。不传时使用 `current_video_profile`。

2026-06 HLS 更新：`h264-hls`、`h265-hls` 应通过 HLS manifest 接口播放，不建议直接使用 `/play`。

权限：任意可用登录用户。该接口支持两种鉴权方式：

- 普通 API 调用：`Authorization: Bearer <jwt-token>`。
- 浏览器 `<video>` 流式播放：`?access_token=<jwt-token>`。这是因为原生 video 标签无法设置 Authorization header。

成功响应不是统一 JSON，而是视频文件流，支持浏览器播放器常用的 Range 请求：

```text
HTTP/1.1 200 OK
Content-Type: video/mp4
```

失败时仍返回统一错误格式：

```json
{
  "code": 0,
  "message": "record not found"
}
```

## GET /api/v1/admin/bilibili/stored/videos/{vid}/profiles

查看视频可用播放版本。

权限：任意可用登录用户。

响应结构见 `docs/API/transcoding.md`。

2026-06 HLS 更新：profile 响应新增 `kind`、`segment_dir`、`segment_count`。`kind=file` 走 `/play`，`kind=hls` 走 HLS manifest 和 segment 接口。

## GET /api/v1/admin/bilibili/stored/videos/{vid}/hls/{profile}/playlist.m3u8

获取 HLS manifest。

权限：任意可用登录用户。支持 `Authorization` 请求头，也支持浏览器播放器使用 `?access_token=<jwt-token>`。

路径参数：

- `profile`：必须是 `h264-hls` 或 `h265-hls`。

成功响应为 `application/vnd.apple.mpegurl` 文本。服务端会把 manifest 中的本地相对分片路径改写为受鉴权保护的 `/segments/{name}` API URL。

## GET /api/v1/admin/bilibili/stored/videos/{vid}/hls/{profile}/segments/{name}

获取 HLS MPEG-TS 分片。

权限：任意可用登录用户。鉴权方式同 HLS manifest。

路径参数：

- `name`：只允许单个 `.ts` 文件名，例如 `segment_00000.ts`。

成功响应为 `video/mp2t` 文件流。

## PUT /api/v1/admin/bilibili/stored/videos/{vid}/profiles/current

设置视频默认播放版本。

权限：仅超级用户。

请求：

```json
{
  "profile": "h264-mp4"
}
```

## POST /api/v1/admin/bilibili/stored/videos/{vid}/transcode

手动转码一个已存储视频。

权限：仅超级用户。

请求：

```json
{
  "target_profile": "h264-mp4"
}
```

响应包含 `job` 和更新后的视频记录。详细字段见 `docs/API/transcoding.md`。

2026-06 HLS 更新：`target_profile` 也支持 `h264-hls`、`h265-hls`。

## GET /api/v1/admin/bilibili/stored/videos/{vid}/cover

显示系统中已经存储的视频封面。服务端会先通过 `vid` 查询 `bilibili_spider_video.cover_path`，确认该记录 `storage_status=stored` 且路径属于系统视频存储目录，然后返回本地封面文件流。

权限：任意可用登录用户。

成功响应不是统一 JSON，而是图片文件流：

```text
HTTP/1.1 200 OK
Content-Type: image/jpeg
```

失败时仍返回统一错误格式。

## POST /api/v1/admin/bilibili/stored/videos/{vid}/reload

重载系统中已经存储的视频，也可以重新下载已被存储清理删除的视频。服务端会按 `vid` 查询 `bilibili_spider_video`，删除原视频文件、原封面文件以及同一 `vid` 文件名前缀下的旧下载产物，然后通过 yt-dlp 重新下载同一个 `bilibili_vid`。

权限：仅超级用户。

重载不会重新分配 `vid`，也不会重新分配存储目录和文件名前缀；新文件仍存储在原 `vid` 对应目录下。重载成功后会更新该行记录的元数据、`cover_path`、`video_path`、`download_time` 和 `storage_status=stored`，并重置旧转码 profile 摘要后按当前转码策略重新 probe/转码。如果启用了存储管理且重载后超过上限，系统仍会执行自动清理。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "video": {
      "vid": "319687372792926208",
      "upload_time": "2026-05-31T08:00:00Z",
      "belong_human": "UP主昵称",
      "bilibili_uid": "123456",
      "bilibili_vid": "BVxxxx",
      "title": "视频标题",
      "description": "视频描述",
      "cover_path": "/absolute/path/video/31/319687372792926208_cover.jpg",
      "video_path": "/absolute/path/video/31/319687372792926208_video.mp4",
      "download_time": "2026-06-01T08:00:00Z",
      "storage_status": "stored"
    }
  }
}
```

## GET /api/v1/admin/bilibili/monitors

查看已经添加的 UP 主监控。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "monitors": [
      {
        "bilibili_uid": "123456",
        "user_name": "UP主昵称",
        "user_describe": "UP主介绍",
        "active": true,
        "interval_seconds": 1800,
        "last_request_time": "2026-06-02T08:00:00Z"
      }
    ]
  }
}
```

- `last_request_time`：该 watcher 上次实际放行给 yt-dlp 的请求时间，未请求过时为空。系统重启恢复 watcher 时会读取该字段；如果距离该字段的时间小于 `interval_seconds`，会等待剩余时间后再请求。

## POST /api/v1/admin/bilibili/up/{uid}/monitor

添加或更新某个 UP 主的视频监控。监控只检查该 UP 主最新 1 条视频，并与 `bilibili_spider_video.bilibili_vid` 对比；不存在则下载，存在则不下载。默认每 30 分钟请求一次，可通过 `interval_seconds` 修改。

请求体：

```json
{
  "interval_seconds": 1800
}
```

字段说明：

- `interval_seconds`：每次请求 Bilibili 的间隔，默认 `1800`，不能小于 `60`。

## PATCH /api/v1/admin/bilibili/up/{uid}/monitor

编辑某个 UP 主监控的抓取间隔。更新后会立即重启该 watcher，并将新间隔写入 `bilibili_watch_id.interval_seconds`。

请求体：

```json
{
  "interval_seconds": 1800
}
```

## DELETE /api/v1/admin/bilibili/up/{uid}/monitor

删除某个 UP 主监控。
