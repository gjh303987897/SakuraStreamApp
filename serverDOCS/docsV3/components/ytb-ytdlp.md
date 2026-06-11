# YouTube yt-dlp 组件

## 功能说明

YouTube yt-dlp 组件负责通过 yt-dlp 抓取 YouTube 频道信息、下载 YouTube 视频、维护监控任务，并把视频元数据写入数据库。

## 职责范围

- 校验 YouTube 频道标识和 YouTube 视频 ID。
- 使用独立的 `ytb` 平台 Cookie 池和请求队列。
- 通过 yt-dlp 抓取频道最近视频信息；抓取信息阶段只读取频道列表，避免逐个请求视频详情页触发 YouTube bot 校验。
- 下载最新视频、封面和 info json。
- 写入 `ytb_spider_video`。
- 维护 `ytb_watch_id` 监控。
- 将 watcher 上次实际放行给 yt-dlp 的时间写入 `ytb_watch_id.last_request_time`。
- 支持视频播放、封面显示和重新下载。

## 目录位置

```text
internal/downloader/ytdlp.go
internal/service/ytb_service.go
internal/api/ytb_handler.go
internal/model/ytb_spider_video.go
internal/model/ytb_watch_id.go
```

## 对外接口

HTTP 接口记录在：

```text
docs/API/ytb.md
```

## 使用示例

1. 在管理后台安全设置中选择 `YouTube` 并上传 Cookie-Editor 导出的 YouTube txt Cookie。
2. 在 YouTube 页面输入频道 ID、`@handle` 或频道主页 URL。
3. 抓取信息、下载最新视频或添加监控。
4. 在 YouTube视频库中查看、播放或重新下载视频。

## 依赖关系

- yt-dlp：抓取 YouTube 频道列表和下载 YouTube 单视频。
- PlatformCookieService：按平台隔离 Cookie 池和请求队列。
- VideoStorage：生成本地存储路径并删除旧产物。
- StorageManagementService：下载完成后执行容量策略检查。
- Repository：读写 `ytb_spider_video` 和 `ytb_watch_id`。

## 生命周期

服务启动时创建 YTBService，并从 `ytb_watch_id` 恢复监控任务。恢复时会根据 `last_request_time + interval_seconds` 延迟首次请求，避免系统重启后立即重复请求仍在间隔内的 watcher。每个监控任务按配置间隔抓取最新 1 条视频，若 `ytb_spider_video.ytb_vid` 不存在则下载。

## 本次变更

下载或重载成功后，YouTube 服务会调用 Transcoding 组件：

- 使用 ffprobe 回写视频编码、音频编码、容器、分辨率、时长和码率。
- 按管理员策略决定是否自动转码。
- 自动转码失败不会撤销已完成的 yt-dlp 下载，但会写入转码失败状态和转码任务日志。
- 如果转码成功且策略要求删除原始文件，只在成功后删除，并把默认播放路径切换到转码产物。

## 扩展点

- 可以把 Bilibili 和 YouTube 的重复服务逻辑进一步抽象为平台 Adapter。
- 可以增加播放列表、Shorts 或直播回放的单独抓取策略。
- 可以增加平台字段映射配置，适配 yt-dlp 对 YouTube 元数据字段的变化。

## 注意事项

- 代码和数据库中使用 `ytb` 命名，避免和 URL/显示文案混淆。
- YouTube 视频 ID 使用 yt-dlp 返回的 `id`，通常是 11 位字符串。
- YouTube 频道抓取依赖 yt-dlp 对 YouTube channel/user/handle URL 的支持。
- watcher 的 `last_request_time` 记录实际放行给 yt-dlp 的时间，不是加入请求队列的时间。
- watcher 自动下载产生的单视频下载请求会在 yt-dlp 队列来源中标明“自动下载任务”。
- yt-dlp 命令执行失败会写入 `ytdlp_failed_requests`，管理员可查看失败日志并重做请求。
- ffprobe/ffmpeg 转码失败写入 `video_transcode_jobs`，管理员可在媒体处理页面查看日志并重试。
- YouTube Cookie 必须是可被 yt-dlp 读取的 Netscape txt Cookie，并且需要包含有效登录态；上传成功只代表系统保存了 Cookie 文件，不代表 YouTube 接受该登录态。
