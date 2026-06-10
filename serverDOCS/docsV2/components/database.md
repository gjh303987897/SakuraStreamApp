# Database 组件

## 功能说明

Database 组件负责连接 PostgreSQL，并通过 Gorm 管理用户、系统配置和 refresh token 表结构。

## 职责范围

- 创建 PostgreSQL 连接。
- 运行 Gorm migration。
- 提供 Repository 使用的 `*gorm.DB`。

## 目录位置

- `internal/database`
- `internal/migration`
- `internal/repository`

## 对外接口

```go
db, err := database.Open(dsn)
err = migration.Run(db)
store := repository.NewStore(db)
```

## 使用示例

服务启动时读取 `DATABASE_DSN`，连接数据库并执行迁移：

```text
DATABASE_DSN="host=localhost user=postgres dbname=video_player_hub port=5432 sslmode=disable TimeZone=UTC"
```

## 依赖关系

- `gorm.io/gorm`
- `gorm.io/driver/postgres`

## 生命周期

1. 启动读取配置。
2. 创建数据库连接。
3. 执行 migration。
4. Repository 在整个服务生命周期内复用连接。

## 扩展点

- 可增加连接池参数配置。
- 可增加独立 migration 版本表。
- 可增加数据库健康检查接口。

## 注意事项

- 用户表名为 `user`。
- 数据库字段时间统一写入 UTC `time.Time`。
- 业务层不直接编写 SQL，数据库操作集中在 Repository。
