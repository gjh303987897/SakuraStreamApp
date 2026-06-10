# Watcher 自动下载记录 API

所有接口都需要管理员 JWT：

```text
Authorization: Bearer <admin-jwt-token>
```

## GET /api/v1/admin/watcher-downloads

列出 watcher 自动发现并下载的视频记录，按记录 ID 倒序返回。

查询参数：

- `limit`：返回数量，默认 `50`，最大 `200`。
- `since_id`：只返回 ID 大于该值的记录，默认 `0`。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "records": [
      {
        "id": "319687372792926208",
        "platform": "bilibili",
        "watcher_id": "123456",
        "watcher_name": "UP主昵称",
        "video_vid": "319687372792926209",
        "platform_video_id": "BVxxxx",
        "title": "视频标题",
        "download_time": "2026-06-06T08:00:00Z",
        "create_time": "2026-06-06T08:00:01Z",
        "notified_at": "2026-06-06T08:00:10Z"
      }
    ]
  }
}
```

字段说明：

- `id`：记录 ID，JSON 中以字符串返回。
- `platform`：平台，当前为 `bilibili` 或 `ytb`。
- `watcher_id`：触发下载的 watcher 标识，Bilibili 为 UP UID，YouTube 为频道 UID。
- `watcher_name`：触发下载的 watcher 名称。
- `video_vid`：系统视频库内的视频 `vid`。
- `platform_video_id`：平台视频 ID，Bilibili 为 BVID，YouTube 为视频 ID。
- `title`：视频标题。
- `download_time`：视频下载完成时间。
- `create_time`：记录创建时间。
- `notified_at`：记录被通知接口取走的时间，未通知时为空。

## GET /api/v1/admin/watcher-downloads/notifications

取出尚未通知过的 watcher 自动下载记录，并将这些记录标记为已通知。Web 管理页使用该接口轮询并弹出通知。

查询参数：

- `limit`：返回数量，默认 `20`，最大 `50`。

响应字段同 `GET /api/v1/admin/watcher-downloads`。

## GET /api/v1/admin/watcher-downloads/retention

查看 watcher 自动下载记录最长保存时间。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "policy": {
      "retention_seconds": 2592000
    }
  }
}
```

## PUT /api/v1/admin/watcher-downloads/retention

设置 watcher 自动下载记录最长保存时间。允许范围为 1 小时到 365 天。保存后会立即删除超过保留时间的旧记录。

请求：

```json
{
  "retention_seconds": 2592000
}
```

响应字段同 `GET /api/v1/admin/watcher-downloads/retention`。
