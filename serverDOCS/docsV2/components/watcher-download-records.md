# Watcher 自动下载记录组件

## 功能说明

记录 Bilibili 和 YouTube watcher 自动发现并下载的视频，为管理页面提供通知、历史查询和记录保留时间配置。

## 职责范围

- watcher 自动下载成功后创建记录。
- 管理员查询自动下载历史记录。
- 管理页面轮询未通知记录时，将记录标记为已通知。
- 保存记录最长保留时间。
- 按保留时间清理过期记录。

## 目录位置

- API 层：`internal/api/watcher_download_handler.go`
- 业务层：`internal/service/watcher_download_service.go`
- 数据访问层：`internal/repository/store.go`
- 数据模型：`internal/model/watcher_download_record.go`
- 前端页面：`web/admin/src/App.tsx`

## 对外接口

HTTP 接口记录在 `docs/API/watcher-downloads.md`。

Service 入口：

- `WatcherDownloadService.RecordBilibiliDownloads`
- `WatcherDownloadService.RecordYTBDownloads`
- `WatcherDownloadService.ListRecords`
- `WatcherDownloadService.PopNotifications`
- `WatcherDownloadService.RetentionPolicy`
- `WatcherDownloadService.UpdateRetentionPolicy`
- `WatcherDownloadService.DeleteExpired`

## 使用示例

Bilibili watcher 自动下载成功后：

```go
err := watcherDownloadService.RecordBilibiliDownloads(ctx, uid, upName, result.Downloaded)
```

管理页轮询通知：

```text
GET /api/v1/admin/watcher-downloads/notifications?limit=20
```

## 依赖关系

- Repository：读写 `watcher_download_records` 和 `system_settings`。
- Snowflake：生成记录 ID。
- `BilibiliService`、`YTBService`：watcher 自动下载成功后调用记录入口。
- Web 管理页：轮询通知接口并展示记录。

## 生命周期

1. 服务启动时创建 `WatcherDownloadService`。
2. 迁移创建 `watcher_download_records` 表。
3. watcher 自动下载新视频后写入记录。
4. 管理页轮询未通知记录并弹出通知。
5. 管理员查看历史记录或调整保留时间。
6. 新记录创建和保留时间更新时会清理过期记录。

## 扩展点

- 可增加更多平台记录入口。
- 可增加记录状态、通知接收人或已读用户维度。
- 可将前端轮询替换为 SSE/WebSocket 推送。

## 注意事项

- 只有 watcher 自动下载的视频会创建记录，管理员手动下载不会创建记录。
- 通知接口会把返回的记录标记为已通知，重复轮询不会重复弹出同一条记录。
- 默认保留时间为 30 天，允许配置范围为 1 小时到 365 天。
- 记录只保存视频元数据和系统视频 ID，不保存 Cookie、Token 或敏感路径。
