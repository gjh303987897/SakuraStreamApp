# Auth 组件

## 功能说明

Auth 组件提供用户注册、登录、JWT 签发、refresh token 轮换、默认超级用户初始化、注册开关管理和基础用户管理能力。

## 职责范围

- 普通用户注册。
- 用户登录和禁用状态校验。
- JWT 生成与校验。
- refresh token 生成、保存、轮换、吊销。
- 启动时检查是否存在超级用户；不存在时创建 `admin/admin`。
- 超级用户开启或关闭注册。
- 超级用户新增普通用户、禁用普通用户、重置普通用户密码。
- 用户修改自己的密码。

## 目录位置

- API 层：`internal/api`
- 业务层：`internal/service`
- 数据访问层：`internal/repository`
- 数据模型：`internal/model`
- 安全工具：`internal/component/security`

## 对外接口

主要 HTTP 接口记录在 `docs/API/auth.md`。

Service 入口：

- `AuthService.Register`
- `AuthService.Login`
- `AuthService.Refresh`
- `AuthService.Logout`
- `AuthService.SetRegistrationEnabled`
- `AuthService.CreateUserByAdmin`
- `UserService.CurrentUser`
- `UserService.SetPeopleUserAvailable`
- `UserService.ResetPeopleUserPassword`
- `UserService.ChangeOwnPassword`

## 使用示例

启动服务后首次运行会自动创建超级用户：

```text
username: admin
password: admin
```

登录成功后，响应体返回 JWT，`refresh_token` 通过 `Path=/api/v1/auth/refresh` 的 HttpOnly Cookie 返回。

系统保证同一个用户同一时刻只有一个有效 refresh token。登录或刷新成功签发新 refresh token 前，会先吊销该用户已有的未吊销 refresh token。

## 依赖关系

- Gin：HTTP 路由和请求处理。
- Gorm：数据库访问和迁移。
- PostgreSQL：持久化用户、系统配置和 refresh token。
- `internal/component/snowflake`：生成用户 `uuid`。
- `internal/component/security`：密码 SHA256、JWT、refresh token。

## 生命周期

1. 服务启动。
2. 连接 PostgreSQL。
3. 执行 Gorm migration。
4. 初始化注册开关默认值。
5. 检查超级用户；不存在则创建 `admin/admin`。
6. 注册 HTTP 路由并提供 API。

## 扩展点

- 可在 `UserService` 中扩展更多用户状态规则。
- 可在 `AuthMiddleware` 后增加更细粒度权限控制。
- 可在 `RefreshToken` 模型中扩展设备信息、IP、User-Agent 等审计字段。

## 注意事项

- 系统只允许一个 `admin`，数据库通过 `role = 'admin'` 的局部唯一索引约束。
- 所有注册和管理员创建的账号均为 `people`。
- 密码按需求使用 SHA256 后存储。
- 不可用用户不能登录，已登录请求也会被鉴权中间件拒绝。
- refresh token 原文不会入库，数据库只保存 SHA256 摘要。
- refresh token 默认有效期为 30 天，可通过 `REFRESH_TOKEN_TTL` 配置。
- 同一用户重复登录或刷新成功后，旧 refresh token 会失效。
