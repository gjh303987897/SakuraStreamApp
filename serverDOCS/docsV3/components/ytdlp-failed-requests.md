# yt-dlp 失败请求记录组件

## 功能说明

该组件负责持久化记录 yt-dlp 命令执行失败的请求，并提供管理员查看、重做和删除失败请求的能力。

## 职责范围

- 捕获 `downloader.CommandError` 类型的 yt-dlp 执行失败。
- 保存请求平台、请求用途、来源标识、结构化参数、脱敏命令参数和失败日志。
- 提供失败请求列表、重做和删除接口。
- 重做时复用现有平台 Service，并强制请求重新进入 yt-dlp 请求队列。

## 目录位置

- 模型：`internal/model/ytdlp_failed_request.go`
- Service：`internal/service/ytdlp_failed_request_service.go`
- Handler：`internal/api/ytdlp_failed_request_handler.go`
- API 文档：`docs/API/ytdlp-failed-requests.md`

## 对外接口

- `YTDLPFailedRequestService.RecordFromError`
- `YTDLPFailedRequestService.List`
- `YTDLPFailedRequestService.Retry`
- `YTDLPFailedRequestService.Delete`
- `WithYTDLPRequestContext`

HTTP 接口：

```text
GET /api/v1/admin/ytdlp-failed-requests
POST /api/v1/admin/ytdlp-failed-requests/{id}/retry
DELETE /api/v1/admin/ytdlp-failed-requests/{id}
```

## 使用示例

```go
ctx = WithYTDLPRequestContext(ctx, YTDLPRequestContext{
    Platform: downloader.PlatformBilibili,
    Operation: YTDLPOperationDownloadBilibiliVideo,
    Source: requestSourceFromContext(ctx),
    Payload: map[string]any{"uid": uid, "vid": bvid},
})
result, err := ytDLP.DownloadBilibiliVideo(ctx, cookieProvider, bvid, dir, base)
if err != nil {
    recordYTDLPFailure(ctx, failureRecorder, err)
    return err
}
```

## 依赖关系

- 依赖 `downloader.CommandError` 判断 yt-dlp 命令执行失败。
- 依赖 `repository.Store` 持久化失败记录。
- 重做时依赖 `BilibiliService` 和 `YTBService`。
- 依赖 `PlatformCookieService` 的队列机制重新放行请求。

## 生命周期

1. 服务启动时通过 migration 创建 `ytdlp_failed_requests` 表。
2. yt-dlp 命令失败时，平台 Service 将失败写入 `ytdlp_failed_requests`。
3. 管理员在 Web 页面查看错误详情。
4. 管理员点击重做后，系统根据原始 payload 重新调用平台 Service，并把请求加入 yt-dlp 队列。
5. 管理员可以删除不再需要的错误记录。

## 扩展点

- 新平台只需要新增 operation 常量和重做分支。
- 可以按平台或 operation 增加筛选接口。
- 可以增加失败记录保留时间配置。

## 注意事项

- 仅记录 yt-dlp 命令执行失败，不记录普通业务校验错误。
- Cookie 文件路径、本地输出路径和常见本地绝对路径会脱敏。
- watcher 自动下载产生的下载请求来源会明确标记为“自动下载任务”。
- 管理员重做请求的来源会标记为“管理员重做”，并附带原请求用途和原来源。
