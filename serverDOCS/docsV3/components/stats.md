# Stats 组件

## 功能说明

Stats 组件负责汇总管理后台需要展示的系统统计数据。

## 职责范围

- 统计视频存储目录总大小。
- 统计 `bilibili_spider_video` 已下载视频总数。
- 统计 `bilibili_watch_id` 已添加 watch 的 UP 主数量。
- 按 `config.yaml` 中配置的时区自然日统计今日新增视频数量、视频文件总大小和视频条目。

## 目录位置

```text
internal/service/stats_service.go
internal/api/stats_handler.go
```

## 对外接口

HTTP 接口记录在：

```text
docs/API/stats.md
```

Service 入口：

```go
stats, err := statsService.Summary(ctx)
```

## 使用示例

```go
statsService := service.NewStatsService(store, videoStorage, cfg.Timezone)
stats, err := statsService.Summary(ctx)
```

## 依赖关系

- Repository：读取 `bilibili_spider_video` 和 `bilibili_watch_id`。
- Video Storage：校验视频文件路径是否属于系统视频目录。
- Config：读取统计使用的业务时区。
- Go 标准库：读取本地文件大小、处理时区。

## 生命周期

服务启动时创建 StatsService。管理员访问统计接口时即时查询数据库并读取本地文件大小。

## 扩展点

- 可以增加平台维度统计。
- 可以增加按周、按月的新增视频统计。
- 可以增加磁盘剩余容量统计。

## 注意事项

- 数据库时间字段按 UTC 保存。
- “今日”按 `config.yaml` 中的 `timezone` 计算自然日边界，然后转换为 UTC 查询 `download_time`。
- 如果配置的时区无效，服务会回退到 `Asia/Shanghai`。
- 今日新增大小只统计 `video_path` 指向的实际视频文件，不包含封面。
- 如果某条记录的视频文件不存在或路径不属于系统视频目录，该条大小按 `0` 处理。
