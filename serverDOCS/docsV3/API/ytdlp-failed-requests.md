# yt-dlp 失败请求 API

所有接口需要管理员登录。

## GET /api/v1/admin/ytdlp-failed-requests

列出 yt-dlp 执行失败的请求。

查询参数：

- `limit`：返回数量，默认 50，最大 200。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "records": [
      {
        "id": "123",
        "platform": "bilibili",
        "operation": "download_bilibili_video",
        "source": "Bilibili watch 自动下载任务 UP 123456 视频 BVxxx",
        "request_payload": "{\"uid\":\"123456\",\"vid\":\"BVxxx\"}",
        "command_args": "[\"--no-warnings\",\"--cookies\",\"[redacted]\"]",
        "error_log": "yt-dlp stderr",
        "retry_count": 0,
        "create_time": "2026-06-08T10:00:00Z",
        "update_time": "2026-06-08T10:00:00Z"
      }
    ]
  }
}
```

字段说明：

- `operation`：原请求用途，例如 `fetch_bilibili_up`、`download_bilibili_video`、`fetch_ytb_creator`、`download_ytb_video`。
- `source`：yt-dlp 请求来源。watcher 自动下载产生的下载请求会标记为“自动下载任务”。
- `request_payload`：重做请求需要的结构化参数 JSON。
- `command_args`：脱敏后的 yt-dlp 参数 JSON，Cookie 文件和本地输出路径会隐藏。
- `error_log`：脱敏后的 yt-dlp 失败日志。
- `retry_count`：管理员手动重做次数。

## POST /api/v1/admin/ytdlp-failed-requests/{id}/retry

重做某个失败请求。重做请求会重新加入 yt-dlp 请求队列，来源会标记为管理员重做，并说明原请求用途和原来源。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {}
}
```

如果重做再次失败，系统会新增一条失败记录，原记录的 `retry_count` 仍会增加。

## DELETE /api/v1/admin/ytdlp-failed-requests/{id}

删除某个失败请求记录。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {}
}
```
