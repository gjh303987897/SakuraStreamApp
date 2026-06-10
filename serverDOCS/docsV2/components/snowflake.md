# Snowflake ID 组件

## 功能说明

Snowflake ID 组件负责生成用户表 `uuid` 字段，保证注册时生成的用户 ID 在单机进程内唯一递增。

## 职责范围

- 根据当前 UTC 毫秒时间生成 ID。
- 支持 worker ID。
- 同一毫秒内使用序列号避免重复。
- 检测系统时钟回拨并返回错误。

## 目录位置

```text
internal/component/snowflake
```

## 对外接口

```go
generator := snowflake.NewGenerator(1)
id, err := generator.NextID()
```

## 使用示例

用户注册或启动时创建默认管理员时，由 Service 调用：

```go
uuid, err := idGenerator.NextID()
```

## 依赖关系

仅依赖 Go 标准库。

## 生命周期

服务启动时创建一个 `Generator` 实例，并注入需要生成用户 ID 的 Service。

## 扩展点

- 多实例部署时通过 `SNOWFLAKE_WORKER_ID` 为不同实例配置不同 worker ID。
- 如需跨服务统一 ID，可将该组件替换为集中式 ID 服务，Service 层无需改变调用方式。

## 注意事项

- worker ID 范围是 `0` 到 `1023`。
- 默认 epoch 为 `2024-01-01T00:00:00Z`。
- 如果系统时钟回拨，`NextID` 会返回错误，调用方应中止当前注册或创建流程。
