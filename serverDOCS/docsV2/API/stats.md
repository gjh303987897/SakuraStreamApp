# 数据统计 API

所有接口都需要超级用户 JWT：

```text
Authorization: Bearer <admin-jwt-token>
```

## GET /api/v1/admin/stats/summary

返回服务器基础数据统计。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "stats": {
      "video_storage_bytes": 1048576,
      "downloaded_video_count": 12,
      "bilibili_watch_up_count": 3,
      "today_new_video_count": 2,
      "today_new_video_bytes": 209715200,
      "today_timezone": "Asia/Shanghai",
      "today_start": "2026-06-02T00:00:00+08:00",
      "today_end": "2026-06-03T00:00:00+08:00",
      "today_new_videos": [
        {
          "vid": "319687372792926208",
          "upload_time": "2026-05-31T08:00:00Z",
          "belong_human": "UP主昵称",
          "bilibili_uid": "123456",
          "bilibili_vid": "BVxxxx",
          "title": "视频标题",
          "description": "视频描述",
          "cover_path": "/absolute/path/video/31/319687372792926208_cover.jpg",
          "video_path": "/absolute/path/video/31/319687372792926208_video.mp4",
          "download_time": "2026-06-02T08:00:00Z",
          "video_size_bytes": 104857600
        }
      ]
    }
  }
}
```

字段说明：

- `video_storage_bytes`：服务器本地视频存储目录的总大小，单位为字节。目录来源为 `VIDEO_STORAGE_ROOT`，默认是项目下的 `video`。
- `downloaded_video_count`：已下载视频数量，通过 `bilibili_spider_video` 表 `count` 得到。
- `bilibili_watch_up_count`：已添加 watch 的 Bilibili UP 主数量，通过 `bilibili_watch_id` 表 `count` 得到。
- `today_new_video_count`：今日新增视频数量，通过 `bilibili_spider_video.download_time` 过滤得到。
- `today_new_video_bytes`：今日新增视频的实际视频文件总大小，单位为字节，只统计 `video_path` 指向的本地视频文件。
- `today_new_videos`：今日新增视频条目，每条包含 `bilibili_spider_video` 原字段和 `video_size_bytes`。
- `today_timezone`：今日统计使用的时区，来自 `config.yaml` 的 `timezone`，默认 `Asia/Shanghai`。
- `today_start` / `today_end`：今日统计窗口，左闭右开，即 `download_time >= today_start` 且 `download_time < today_end`。

时区说明：

数据库时间字段统一保存 UTC。统计“今天”时，服务端先使用 `config.yaml` 中的 `timezone` 计算本地日期的 00:00 到次日 00:00，再将这两个边界转换为 UTC 后查询 `bilibili_spider_video.download_time`。这样即使服务器系统时区不同，也不会影响业务配置时区下“今天”的判定。
