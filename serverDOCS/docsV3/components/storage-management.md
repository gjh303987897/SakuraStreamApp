# Storage Management 组件

## 功能说明

Storage Management 组件负责管理视频存储库容量上限，并在下载任务完成后清理超出上限的本地视频文件。

## 职责范围

- 读取和保存视频存储自动清理策略。
- 统计 `/video` 当前占用大小。
- 在策略开启且超过容量上限时，选择最早下载的视频进行清理。
- 删除视频、封面和同 `vid` 文件名前缀下的下载产物。
- 保留 `bilibili_spider_video` 数据库记录，并将 `storage_status` 标记为 `deleted`。

## 目录位置

```text
internal/service/storage_management_service.go
internal/api/storage_handler.go
```

## 对外接口

HTTP 接口记录在：

```text
docs/API/storage.md
```

Service 入口：

```go
policy, err := storageManagementService.Policy(ctx)
policy, err = storageManagementService.UpdatePolicy(ctx, true, 10*1024*1024*1024)
result, err := storageManagementService.Enforce(ctx)
```

## 使用示例

```go
storageManagementService := service.NewStorageManagementService(store, videoStorage)
_, err := storageManagementService.Enforce(ctx)
```

`BilibiliService` 在新视频下载完成和视频重载完成后调用 `Enforce`。

## 本次变更

转码版本与原始视频使用同一个 `vid` 文件名前缀。存储清理删除一个视频时，会删除该 `vid` 下的原始视频、H.264/H.265 MP4 转码版本、HLS manifest、HLS 分片目录、封面和 info json，然后将视频记录标记为 `deleted`。

2026-06 HLS 更新：HLS 分片目录命名为 `*_video.h264_hls/` 或 `*_video.h265_hls/`，由 `VideoStorage.RemoveVIDArtifacts` 随同 `*_video.*` 产物一起删除。

自动转码在下载记录写入之后、存储清理执行之前进行，因此新产生的转码文件会计入本次容量检查。

## 依赖关系

- Repository：读取和更新 `system_settings`、`bilibili_spider_video`。
- Video Storage：统计目录大小并删除指定 `vid` 的本地下载产物。
- Go 标准库：处理时间、日志和数字转换。

## 生命周期

服务启动时创建组件。策略默认关闭。管理员保存策略后写入 `system_settings`，后续每次下载任务完成后即时读取策略并执行容量检查。

## 扩展点

- 可以增加按平台、UP 主或标签的清理优先级。
- 可以增加保留最近 N 个视频的策略。
- 可以扩展为对象存储生命周期管理。

## 注意事项

- 数据库记录不会因为清理而删除，视频库仍会展示已清理的视频。
- 已清理视频的 `storage_status` 为 `deleted`，不能播放或查看封面，但可以通过重载接口重新下载。
- 清理只会删除属于 `VIDEO_STORAGE_ROOT` 的文件，避免任意路径删除风险。
- 清理后视频表中的 profile 摘要可能仍保留历史信息，但播放和封面接口会先检查 `storage_status`，不会返回已删除的本地文件。
