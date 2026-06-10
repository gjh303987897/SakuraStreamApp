# Request Control 组件

## 功能说明

Request Control 组件负责统一控制 yt-dlp 请求在平台 Cookie 池上的使用节奏，降低同一平台请求过于密集触发风控的风险。

## 职责范围

- 为每个平台维护一个有序请求队列。
- 每次 yt-dlp 请求前，从对应平台 Cookie 池中选择最久未使用的 Cookie。
- 分配 Cookie 后立即更新该 Cookie 的 `last_used_time`。
- 如果所有 Cookie 都未满足平台请求间隔，将请求保留在队列中等待。
- 后台 worker 每分钟检查队列；新请求入队时也会触发一次检查。
- 向管理员提供队列可视化、取消待放行请求、手动放行待放行请求的能力。
- 记录每个队列任务的来源，例如手动下载、手动重载或 watch 自动检查。
- watcher 自动下载产生的下载请求来源会明确标记为“自动下载任务”。
- 管理后台“抓取信息”、“下载最新”和“添加监控”接口可由客户端选择是否进入队列；未进入队列时不受冷却间隔阻塞。
- watcher 自动检查和自动下载始终使用队列模式，不绕过请求控制。
- 支持管理员在 Web 页面中查看和修改平台请求间隔。
- yt-dlp 命令执行失败由 `YTDLPFailedRequestService` 持久化记录，管理员可在 Web 页面单独查看、重做或删除。

## 目录位置

```text
internal/service/platform_cookie_service.go
internal/repository/store.go
internal/api/platform_handler.go
```

## 对外接口

HTTP 接口记录在：

```text
docs/API/bilibili.md
docs/API/ytb.md
```

核心接口：

```go
cookie, ok, err := platformCookieService.PlatformCookie(ctx, "bilibili")
cookie, ok, err = platformCookieService.PlatformCookie(ctx, "ytb")
items, err := platformCookieService.RequestQueue("bilibili")
err := platformCookieService.CancelQueuedRequest("bilibili", id)
err = platformCookieService.ReleaseQueuedRequest("bilibili", id)
interval, err := platformCookieService.RequestInterval("bilibili")
interval, err := platformCookieService.SetRequestInterval(ctx, "bilibili", 60)
```

## 使用示例

yt-dlp 封装在执行命令前调用 CookieProvider：

```go
cookie, ok, err := provider.PlatformCookie(ctx, platform)
```

`PlatformCookie` 会阻塞直到：

- 找到满足冷却间隔的 Cookie 并返回；
- 平台没有配置 Cookie，直接放行无 Cookie 请求；
- 请求被取消或发生错误。

未进入队列的接口会通过 downloader 的立即请求标记调用 `ImmediatePlatformCookie`，直接选择最久未使用的 Cookie 并更新 `last_used_time`，不创建队列任务。

管理员手动放行待放行任务时，Request Control 会把该任务移到对应平台队列头部，并使用 `AcquireLeastRecentlyUsedPlatformCookie` 选择最久未使用的 Cookie。该路径只跳过冷却等待，不跳过 Cookie 轮换和 `last_used_time` 更新。

## 依赖关系

- Platform Cookie 表：读取 Cookie 池和 `last_used_time`。
- Config：读取 `platform_request_intervals`。
- System Settings：持久化管理员在 Web 页面修改的请求间隔。
- Go goroutine/ticker：维护后台队列检查。

## 生命周期

服务启动时创建 PlatformCookieService，并启动请求队列 worker。队列是内存结构，服务重启后不会保留历史队列。

## 扩展点

- 可增加持久化队列。
- 可增加不同任务类型的优先级。
- 可增加 WebSocket/SSE 推送队列变化。
- 可为更多平台配置不同请求间隔。
- 可增加按管理员记录手动放行审计日志。

## 注意事项

- 队列按平台独立维护，同一平台内部保持先进先出。
- 当前已接入 `bilibili` 和 YouTube（内部平台键为 `ytb`），新增平台时需要先加入平台白名单和默认请求间隔。
- 每次检查会遍历该平台所有 Cookie，选择最久未使用的一条，最大化利用多 Cookie 池。
- `platform_request_intervals` 是每个 Cookie 的冷却时间，不是整个平台全局冷却时间。
- Web 页面修改的请求间隔会持久化到 `system_settings`，优先级高于 `config.yaml`。
- `dispatched` 表示请求已经拿到 Cookie 并被放行给 yt-dlp，不代表 yt-dlp 命令最终下载成功。
- yt-dlp 命令最终执行失败会写入 `ytdlp_failed_requests`，不依赖内存队列历史。
- 手动放行只适用于 `pending` 或 `waiting` 状态的任务，已放行、失败或取消的任务不能再次放行。
