# Transcoding 组件

## 功能说明

Transcoding 组件负责使用 `ffprobe` 查询本地视频媒体信息，并使用 `ffmpeg` 将已存储视频转码为管理员指定的 MP4 或 HLS 编码版本。

## 职责范围

- 读取和保存自动转码策略。
- 调用 `ffprobe` 查询视频编码、音频编码、容器、分辨率、时长和码率。
- 调用 `ffmpeg` 执行白名单 profile 转码。
- 管理 `h264-mp4`、`h265-mp4`、`h264-hls`、`h265-hls` 等可用播放版本。
- 为 HLS profile 生成 `.m3u8` manifest 和 MPEG-TS `.ts` 分片目录，并通过受鉴权保护的 API 对外提供 manifest 和 segment。
- 记录转码任务状态和失败日志。
- 支持管理员手动转码、重试和删除转码任务记录。
- 在下载或重载完成后按策略自动 probe 和转码。
- 串行执行 ffmpeg 转码，避免多个重 CPU/IO 任务同时运行导致资源争用。

## 目录位置

```text
internal/transcoder
internal/service/transcode_service.go
internal/api/transcoding_handler.go
internal/model/video_profile.go
internal/model/video_transcode_job.go
```

## 对外接口

HTTP 接口记录在：

```text
docs/API/transcoding.md
```

Service 入口：

```go
policy, err := transcodeService.Policy(ctx)
policy, err = transcodeService.UpdatePolicy(ctx, policy)
video, err := transcodeService.AfterBilibiliVideoStored(ctx, vid)
job, video, err := transcodeService.TranscodeBilibiliVideo(ctx, vid, "h264-mp4", "管理员手动转码", false, 4)
profiles, current, err := transcodeService.BilibiliProfiles(ctx, vid)
playlist, err := transcodeService.BilibiliHLSPlaylist(ctx, vid, "h264-hls", segmentURLBuilder)
segmentPath, err := transcodeService.BilibiliHLSSegmentPath(ctx, vid, "h264-hls", "segment_00000.ts")
```

## 使用示例

管理员开启自动转码：

```json
{
  "enabled": true,
  "target_profile": "h264-hls",
  "delete_original": false,
  "ffmpeg_threads": 4
}
```

转码产物命名：

```text
318889277755396098_video.mp4
318889277755396098_video.h264.mp4
318889277755396098_video.h265.mp4
318889277755396098_video.h264.m3u8
318889277755396098_video.h264_hls/segment_00000.ts
318889277755396098_video.h265.m3u8
318889277755396098_video.h265_hls/segment_00000.ts
```

## 依赖关系

- `ffprobe`：查询媒体信息。
- `ffmpeg`：执行转码。
- Video Storage：校验输入输出路径必须在 `VIDEO_STORAGE_ROOT` 内。
- Repository：读写 `system_settings`、视频表和 `video_transcode_jobs`。
- Snowflake：生成转码任务 ID。

## 生命周期

1. 服务启动时创建 `FFProbe`、`FFmpegTranscoder` 和 `TranscodeService`。
2. 下载或重载视频成功后，服务先 probe 原视频并写入媒体信息。
3. 如果自动转码策略开启且目标不是 `none`，服务创建转码任务并同步执行 ffmpeg。
4. 转码成功后写入可用 profile，更新当前播放路径；如果策略要求删除原视频，只在成功后删除。
5. 转码失败时保留原视频，任务记录为 `failed`，错误写入 `error_log`。

2026-06 HLS 更新：HLS profile 的当前播放路径保存为 `.m3u8` manifest，前端管理页会使用 HLS manifest 接口播放；普通 MP4 profile 仍使用 `/play` 文件流接口。

同一进程内同时提交多个转码请求时，服务会逐个执行 ffmpeg；后提交的请求会等待前一个 ffmpeg 完成。

## 扩展点

- 增加更多转码 profile。
- 增加异步转码 worker。
- 增加硬件编码器 profile。
- 增加字幕、章节和封面复制策略。
- 增加多码率 HLS 或 fMP4 HLS。当前实现固定为单码率 MPEG-TS HLS。

## 注意事项

- 当前 profile 支持 MP4 单文件和 HLS 两类产物；HLS 使用 MPEG-TS 分片，不做多码率。
- H.265 使用软件编码器 `libx265`。
- 线程控制只使用 `ffmpeg -threads N`，不绑定 CPU 核心。
- `ffmpeg_threads=0` 表示不显式传入 `-threads`。
- 客户端不能提交任意本地路径；probe 和 transcode 只针对数据库已知视频路径。
- HLS segment 文件名只允许单个 `.ts` 文件名，防止路径穿越。
- ffmpeg stderr 会做路径脱敏并截断后写入失败日志。
