# Config 组件

## 功能说明

Config 组件负责加载服务启动配置。

## 职责范围

- 提供后端服务运行所需默认配置。
- 从 `config.yaml` 读取用户配置。
- 从环境变量读取覆盖配置。
- 校验业务时区配置。

## 目录位置

```text
internal/config/config.go
config.yaml
```

## 对外接口

```go
cfg := config.Load()
```

## 使用示例

```yaml
timezone: Asia/Shanghai
platform_request_intervals:
  bilibili: 60s
```

启动时默认读取：

```text
config.yaml
```

也可以通过环境变量指定配置文件：

```bash
CONFIG_PATH=/path/to/config.yaml go run ./cmd/server
```

## 依赖关系

- `github.com/goccy/go-yaml`：解析 YAML。
- Go 标准库：读取文件、环境变量和校验时区。

## 生命周期

服务启动时调用一次 `config.Load()`。配置被注入到各个服务组件中，运行期间不会自动重新加载。

## 扩展点

- 后续可以继续把数据库、存储目录、yt-dlp 等配置迁入 `config.yaml`。
- 可以增加启动时配置校验错误输出。

## 注意事项

- 配置优先级为：默认值 < `config.yaml` < 环境变量。
- `platform_request_intervals` 配置同一平台每个 Cookie 的 yt-dlp 请求冷却时间，支持 Go duration 格式，例如 `60s`、`5m`。
- 管理员在 Web 页面修改的请求间隔会持久化到数据库 `system_settings`，服务启动后会覆盖 `config.yaml` 中的对应平台间隔。
- 如果 `timezone` 无效，会回退到 `Asia/Shanghai`。
- 数据库时间保存策略不受 `timezone` 影响，仍然保存 UTC。
