# Bilibili yt-dlp 组件

## 功能说明

该组件负责通过 yt-dlp 抓取 Bilibili UP 主信息、下载 UP 主视频、保存封面和记录视频元信息，并支持对 UP 主最新视频进行轮询监控。

## 职责范围

- 配置多条平台 Cookie，并按最久未使用策略轮换。
- 通过请求控制层统一节流所有 yt-dlp 请求。
- 调用 yt-dlp 获取 UP 主视频列表，并对每个 BVID 再抓取单视频详情。
- 调用 yt-dlp 下载单个 Bilibili 视频。
- 重载已存储视频，复用原 `vid`、目录和文件名前缀重新下载。
- 保存封面、视频和 info json。
- 将下载结果写入 `bilibili_spider_video`。
- 将监控 UP 主 UID 写入 `bilibili_watch_id`。
- 将抓取到的 UP 主昵称和介绍写入 `bilibili_watch_id.user_name`、`bilibili_watch_id.user_describe`。
- 将监控间隔写入 `bilibili_watch_id.interval_seconds`，支持后续编辑。
- 将 watcher 上次实际放行给 yt-dlp 的时间写入 `bilibili_watch_id.last_request_time`。
- 定时检查最新视频并自动下载新增视频。

## 目录位置

- yt-dlp 封装：`internal/downloader`
- 业务服务：`internal/service/bilibili_service.go`
- 本地存储：`internal/storage`
- 数据模型：`internal/model/bilibili_spider_video.go`、`internal/model/bilibili_watch_id.go`
- API：`internal/api/bilibili_handler.go`

## 对外接口

HTTP 接口记录在 `docs/API/bilibili.md`。

Service 入口：

- `BilibiliService.FetchUPInfo`
- `BilibiliService.DownloadLatest`
- `BilibiliService.ReloadStoredVideo`
- `BilibiliService.AddMonitor`
- `BilibiliService.UpdateMonitorInterval`
- `BilibiliService.RemoveMonitor`

## 使用示例

配置 Cookie：

```text
使用 Cookie-Editor 导出 Netscape 格式 txt 文件，通过 multipart 表单字段 file 上传。
```

下载最新三个视频：

```json
{
  "latest_count": 3
}
```

## 依赖关系

- yt-dlp 可执行文件。
- PostgreSQL 和 Gorm。
- Snowflake ID 组件。
- 平台 Cookie 服务。
- 请求控制队列。
- 本地视频存储组件。

## 生命周期

1. 服务启动时初始化 yt-dlp 组件和视频存储目录。
2. 服务启动时恢复 `bilibili_watch_id` 中已持久化的监控 UID，并根据 `last_request_time + interval_seconds` 延迟首次请求。
3. 管理员通过 API 配置 Cookie、抓取信息、下载视频或添加监控。
4. 下载成功后写入 `bilibili_spider_video`。

## 本次变更

下载或重载成功后，Bilibili 服务会调用 Transcoding 组件：

- 使用 ffprobe 回写 `video_codec`、`audio_codec`、`container_format`、`duration_seconds`、`bit_rate`、`width`、`height`。
- 按管理员策略决定是否自动转码。
- 自动转码失败不会撤销已完成的 yt-dlp 下载，但会写入转码失败状态和转码任务日志。
- 如果转码成功且策略要求删除原始文件，只在成功后删除，并把默认播放路径切换到转码产物。

## 扩展点

- `internal/downloader` 可扩展 YouTube、Twitter/X 等平台。
- 平台 Cookie 表支持同一 `platform` 下多条记录，新增平台时可复用同一轮换策略。
- 监控调度当前为进程内 goroutine，后续可替换为统一 scheduler。

## 注意事项

- Cookie 原文不会在 API 响应和日志中输出。
- Cookie API 只返回前 6 位和后 6 位预览、配置时间、上次使用时间；yt-dlp 每次请求前进入请求控制队列，选择 `last_used_time` 最早且满足冷却间隔的 Cookie 并更新使用时间。
- Bilibili UID 只允许数字，视频 ID 只允许 BV、av 或数字形式。
- 默认 User-Agent 模拟桌面浏览器，可通过 `YTDLP_USER_AGENT` 配置。
- yt-dlp 调用使用 `--cookies`、`--user-agent` 和 `Referer` header，以提升 Bilibili 请求成功率。
- UP 主列表抓取先使用 `-J --flat-playlist` 获取最近 BVID，再对每个 BVID 使用 `-J --no-playlist` 抓取单视频详情；视频标题、上传时间、UP 主昵称以单视频详情为准。
- watcher 自动检查只使用 `-J --flat-playlist` 获取最新 BVID，用于判断是否需要下载；只有发现新视频时才会再发起下载请求，避免启动时为同一 watcher 创建不必要的详情请求。
- 抓取信息最多返回最近 10 条，下载最新最多下载 5 条。
- 监控只检查最新 1 条视频，默认每 30 分钟请求一次，管理员可编辑每个 watcher 的请求间隔。
- watcher 的 `last_request_time` 记录实际放行给 yt-dlp 的时间，不是加入请求队列的时间；服务重启不会立即重复请求仍在间隔内的 watcher。
- watcher 自动下载产生的单视频下载请求会在 yt-dlp 队列来源中标明“自动下载任务”。
- yt-dlp 命令执行失败会写入 `ytdlp_failed_requests`，管理员可查看失败日志并重做请求。
- ffprobe/ffmpeg 转码失败写入 `video_transcode_jobs`，管理员可在媒体处理页面查看日志并重试。
- 如果 yt-dlp 没有返回上传时间或标题，服务会中止写库，避免把下载时间误写成平台上传时间。
- 监控最小间隔为 60 秒，避免频繁请求 Bilibili。
