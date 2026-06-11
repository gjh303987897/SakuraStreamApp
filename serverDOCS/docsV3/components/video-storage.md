# Video Storage 组件

## 功能说明

Video Storage 组件负责为下载视频生成本地存储目录。

## 职责范围

- 创建视频根目录。
- 根据平台生成的 `vid` 拆分子目录。
- 返回下载文件需要使用的目录和文件名前缀。
- 删除某个 `vid` 对应的旧视频、旧封面和旧 info json。
- 统计视频根目录下所有文件的总大小。

## 目录位置

```text
internal/storage
```

## 对外接口

```go
store, err := storage.NewVideoStorage("video")
dir, base, err := store.DirForVID(vid)
err = store.RemoveVIDArtifacts(vid, oldVideoPath, oldCoverPath)
sizeBytes, err := store.SizeBytes()
```

## 使用示例

当 `vid=318889277755396098` 时，文件会存储在：

```text
video/31/318889277755396098_video.xxx
video/31/318889277755396098_cover.xxx
```

## 本次变更

转码产物沿用同一个 `vid` 的目录和文件名前缀，在扩展名前追加编码标识：

```text
video/31/318889277755396098_video.mp4
video/31/318889277755396098_video.h264.mp4
video/31/318889277755396098_video.h265.mp4
video/31/318889277755396098_video.h264.m3u8
video/31/318889277755396098_video.h264_hls/segment_00000.ts
video/31/318889277755396098_video.h265.m3u8
video/31/318889277755396098_video.h265_hls/segment_00000.ts
```

2026-06 HLS 更新：`RemoveVIDArtifacts` 的 `*_video.*` 匹配会同时删除原始视频、MP4 转码版本、HLS manifest 和 HLS 分片目录。视频重载和存储清理不需要额外传入每个 profile 路径。

## 依赖关系

仅依赖 Go 标准库。

## 生命周期

服务启动时初始化根目录。每次下载视频前，根据 `vid` 创建对应子目录。
视频重载时，根据 `vid` 删除旧产物，再复用同一目录和文件名前缀重新下载。
统计接口调用时，会递归遍历视频根目录并计算文件大小。

## 扩展点

- 可以扩展为对象存储。
- 可以增加磁盘容量检查。
- 可以增加文件校验和记录。

## 注意事项

- 默认根目录为项目下 `video`，可通过 `VIDEO_STORAGE_ROOT` 配置。
- 目录拆分使用 `vid` 十进制字符串的前两位。
- 转码输入输出路径必须属于 `VIDEO_STORAGE_ROOT`，否则服务会拒绝执行。
