# Storage API

所有接口都需要管理员鉴权。

## GET /api/v1/admin/storage/policy

查看视频存储库自动清理策略。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "policy": {
      "enabled": true,
      "max_bytes": 10737418240,
      "current_bytes": 5368709120
    }
  }
}
```

字段说明：

- `enabled`：是否开启自动清理。
- `max_bytes`：视频存储库最大容量，单位字节。开启自动清理时必须大于 `0`。
- `current_bytes`：当前 `/video` 存储目录大小，单位字节。

## PUT /api/v1/admin/storage/policy

配置视频存储库自动清理策略。

请求：

```json
{
  "enabled": true,
  "max_bytes": 10737418240
}
```

响应字段同 `GET /api/v1/admin/storage/policy`。

## POST /api/v1/admin/storage/cleanup

立即执行一次存储清理检查。

如果自动清理未开启，或者当前 `/video` 大小没有超过 `max_bytes`，不会删除任何文件。

如果超过上限，系统会按 `bilibili_spider_video.download_time asc` 选择最早下载且 `storage_status=stored` 的视频，删除该视频、封面和同 `vid` 前缀的下载产物，并将该条记录标记为 `storage_status=deleted`。系统会重复执行直到存储大小不超过上限，或者没有可清理的视频。

## 本次变更

如果视频存在转码版本，清理同一个 `vid` 时会同时删除：

- 原始视频文件。
- `*.h264.mp4`、`*.h265.mp4` 等转码产物。
- `*.h264.m3u8`、`*.h265.m3u8` HLS manifest。
- `*.h264_hls/`、`*.h265_hls/` HLS 分片目录。
- 封面文件。
- info json。

清理接口的响应结构保持不变。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "result": {
      "policy": {
        "enabled": true,
        "max_bytes": 10737418240,
        "current_bytes": 9663676416
      },
      "before_bytes": 11811160064,
      "after_bytes": 9663676416,
      "deleted": [
        {
          "vid": "319687372792926208",
          "bilibili_vid": "BVxxxx",
          "title": "视频标题",
          "storage_status": "deleted"
        }
      ]
    }
  }
}
```
