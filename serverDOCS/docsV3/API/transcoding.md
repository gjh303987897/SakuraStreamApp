# Transcoding API

所有策略、任务和手动转码接口都需要管理员鉴权。

视频 profile 列表接口允许任意可用登录用户访问，用于播放器切换可用编码版本。

## 本次变更

- 新增 ffprobe 媒体信息查询与 ffmpeg 转码能力。
- 新增自动转码策略，默认关闭，默认目标为 `none`。
- 新增转码任务记录，失败日志会保存在 `video_transcode_jobs.error_log`。
- Bilibili 和 YouTube 播放接口支持 `profile` 查询参数。
- 2026-06 HLS 更新：新增 `h264-hls`、`h265-hls` 目标 profile；HLS 使用 `.m3u8` manifest 和 MPEG-TS `.ts` 分片，分片存放在同目录下的独立子目录。
- 2026-06 HLS 更新：新增 HLS manifest 和 segment 访问接口，权限与普通视频播放一致，支持浏览器播放器使用 `?access_token=<jwt-token>`。

## GET /api/v1/admin/transcoding/policy

查看转码策略。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "policy": {
      "enabled": false,
      "target_profile": "none",
      "delete_original": false,
      "ffmpeg_threads": 0
    }
  }
}
```

字段说明：

- `enabled`：是否在视频下载或重载完成后自动转码。
- `target_profile`：自动转码目标，支持 `none`、`h264-mp4`、`h265-mp4`、`h264-hls`、`h265-hls`。
- `delete_original`：转码成功后是否删除原始视频文件。
- `ffmpeg_threads`：传给 `ffmpeg -threads` 的线程数。`0` 表示不显式传入，由 ffmpeg 自动决定。

## PUT /api/v1/admin/transcoding/policy

保存转码策略。

请求：

```json
{
  "enabled": true,
  "target_profile": "h264-hls",
  "delete_original": false,
  "ffmpeg_threads": 4
}
```

响应字段同 `GET /api/v1/admin/transcoding/policy`。

## GET /api/v1/admin/transcoding/jobs

查看转码任务记录。

查询参数：

- `limit`：返回数量，默认 `100`。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "jobs": [
      {
        "id": "320000000000000000",
        "platform": "bilibili",
        "video_vid": "319687372792926208",
        "platform_video_id": "BVxxxx",
        "title": "视频标题",
        "target_profile": "h264-mp4",
        "source_profile": "original",
        "source": "自动转码",
        "status": "failed",
        "error_log": "ffmpeg failed: ...",
        "retry_count": 0,
        "started_at": "2026-06-09T08:00:00Z",
        "completed_at": "2026-06-09T08:01:00Z",
        "create_time": "2026-06-09T08:00:00Z",
        "update_time": "2026-06-09T08:01:00Z"
      }
    ]
  }
}
```

状态说明：

- `pending`：已创建，等待执行。
- `running`：正在执行 ffmpeg。
- `success`：转码成功。
- `failed`：转码失败，`error_log` 保存失败日志。

## POST /api/v1/admin/transcoding/jobs/{id}/retry

重试指定转码任务。

重试会创建新的转码任务，`source` 会标记为管理员重做，并说明原请求来源。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "job": {
      "id": "320000000000000001",
      "source": "管理员重做：原请求为自动转码",
      "target_profile": "h264-mp4",
      "status": "success"
    }
  }
}
```

## DELETE /api/v1/admin/transcoding/jobs/{id}

删除指定转码任务记录。不会删除视频文件。

## POST /api/v1/admin/bilibili/stored/videos/{vid}/transcode

手动转码一个 Bilibili 已存储视频。

请求：

```json
{
  "target_profile": "h264-hls"
}
```

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "job": {},
    "video": {}
  }
}
```

## POST /api/v1/admin/ytb/stored/videos/{vid}/transcode

手动转码一个 YouTube 已存储视频。请求与响应格式同 Bilibili 手动转码接口。

## GET /api/v1/admin/bilibili/stored/videos/{vid}/profiles

查看 Bilibili 视频可用播放版本。

权限：任意可用登录用户。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "current_profile": "h264-mp4",
    "profiles": [
      {
        "profile": "original",
        "label": "原始文件",
        "kind": "file",
        "video_codec": "vp9",
        "audio_codec": "opus",
        "container_format": "matroska",
        "duration_seconds": 120,
        "bit_rate": 3500000,
        "width": 1920,
        "height": 1080,
        "size_bytes": 52428800,
        "create_time": "2026-06-09T08:00:00Z"
      },
      {
        "profile": "h264-hls",
        "label": "H.264 HLS",
        "kind": "hls",
        "path": "/video/31/318889277755396098_video.h264.m3u8",
        "segment_dir": "/video/31/318889277755396098_video.h264_hls",
        "segment_count": 32,
        "video_codec": "h264",
        "audio_codec": "aac",
        "container_format": "hls",
        "duration_seconds": 120,
        "bit_rate": 3500000,
        "width": 1920,
        "height": 1080,
        "size_bytes": 49300000,
        "create_time": "2026-06-09T08:10:00Z"
      }
    ]
  }
}
```

字段说明：

- `profile`：播放版本标识，可能为 `original`、`h264-mp4`、`h265-mp4`、`h264-hls`、`h265-hls`。
- `kind`：播放版本类型。`file` 表示单文件视频，使用 `/play` 接口；`hls` 表示 HLS，使用 `/hls/{profile}/playlist.m3u8` 和 `/segments/{name}` 接口。
- `path`：服务端本地文件路径，仅用于管理页展示和排查，不应由客户端直接读取。
- `segment_dir`：HLS 分片目录，仅 `kind=hls` 时返回。
- `segment_count`：HLS 分片数量，仅 `kind=hls` 时返回。

## GET /api/v1/admin/ytb/stored/videos/{vid}/profiles

查看 YouTube 视频可用播放版本。权限和响应格式同 Bilibili profile 列表。

## PUT /api/v1/admin/bilibili/stored/videos/{vid}/profiles/current

管理员设置 Bilibili 视频默认播放版本。

请求：

```json
{
  "profile": "h264-mp4"
}
```

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "video": {}
  }
}
```

## PUT /api/v1/admin/ytb/stored/videos/{vid}/profiles/current

管理员设置 YouTube 视频默认播放版本。请求与响应格式同 Bilibili。

## GET /api/v1/admin/bilibili/stored/videos/{vid}/hls/{profile}/playlist.m3u8

获取 Bilibili HLS manifest。

权限：任意可用登录用户。

路径参数：

- `vid`：系统内部视频 VID。
- `profile`：必须是 `h264-hls` 或 `h265-hls`。

鉴权：

- 支持 `Authorization: Bearer <jwt-token>`。
- 支持 `?access_token=<jwt-token>`，用于浏览器播放器加载 manifest 和后续 ts 分片。

成功响应不是统一 JSON，而是 HLS manifest：

```text
HTTP/1.1 200 OK
Content-Type: application/vnd.apple.mpegurl; charset=utf-8

#EXTM3U
#EXT-X-VERSION:3
#EXTINF:6.000000,
/api/v1/admin/bilibili/stored/videos/318889277755396098/hls/h264-hls/segments/segment_00000.ts?access_token=...
```

服务端会验证 manifest 路径和分片目录都属于 `VIDEO_STORAGE_ROOT`，并把本地相对分片路径改写为受鉴权保护的 API URL。

## GET /api/v1/admin/bilibili/stored/videos/{vid}/hls/{profile}/segments/{name}

获取 Bilibili HLS MPEG-TS 分片。

权限：任意可用登录用户。鉴权方式同 HLS manifest。

路径参数：

- `name`：分片文件名，只允许单个 `.ts` 文件名，例如 `segment_00000.ts`。包含 `/`、`\` 或 `..` 的名称会被拒绝。

成功响应不是统一 JSON，而是分片文件流：

```text
HTTP/1.1 200 OK
Content-Type: video/mp2t
```

## GET /api/v1/admin/ytb/stored/videos/{vid}/hls/{profile}/playlist.m3u8

获取 YouTube HLS manifest。权限、鉴权和响应格式同 Bilibili HLS manifest。

## GET /api/v1/admin/ytb/stored/videos/{vid}/hls/{profile}/segments/{name}

获取 YouTube HLS MPEG-TS 分片。权限、鉴权和响应格式同 Bilibili HLS segment。

## 播放接口 profile 参数

以下播放接口新增 `profile` 查询参数：

- `GET /api/v1/admin/bilibili/stored/videos/{vid}/play?profile=h264-mp4`
- `GET /api/v1/admin/ytb/stored/videos/{vid}/play?profile=h265-mp4`

如果不传 `profile`，服务端使用视频记录中的 `current_video_profile`。

HLS profile 不推荐直接通过 `/play` 接口播放。管理页会根据 profile 自动选择：

- `kind=file`：使用 `/play?profile=...`。
- `kind=hls`：使用 `/hls/{profile}/playlist.m3u8`，并由 manifest 引用 `/segments/{name}`。
