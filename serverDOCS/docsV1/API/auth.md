# 用户认证 API

所有接口返回统一 JSON 格式。

成功：

```json
{
  "code": 200,
  "message": "success",
  "data": {}
}
```

失败：

```json
{
  "code": 0,
  "message": "error message"
}
```

## POST /api/v1/auth/login

用户登录。不可用用户不能登录。

请求体：

```json
{
  "username": "admin",
  "password": "admin"
}
```

字段说明：

- `username`：用户名，3 到 64 位，只允许字母、数字、下划线、点、`@`、短横线。
- `password`：密码，4 到 128 位。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "user": {
      "uuid": "318889277755396096",
      "create_time": "2026-05-31T08:00:00Z",
      "username": "admin",
      "role": "admin",
      "available": true
    },
    "token": "jwt-token",
    "expires_at": "2026-05-31T08:30:00Z",
    "expires_in": 1800
  }
}
```

响应 Cookie：

- `refresh_token`：刷新 JWT 的 token，仅通过 Cookie 返回。
- `Path=/api/v1/auth/refresh`
- `HttpOnly=true`
- `SameSite=Lax`
- 有效期默认 30 天，用户必须至少每 30 天重新登录一次。
- 同一个用户同一时刻只会保留一个有效 refresh token；登录成功签发新 refresh token 时，会自动吊销该用户之前未吊销的 refresh token。

## POST /api/v1/auth/register

普通用户注册。注册功能由超级用户开启或关闭；所有通过该接口注册的用户都是 `people`。

请求体：

```json
{
  "username": "user01",
  "password": "123456"
}
```

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "user": {
      "uuid": "318889277755396097",
      "create_time": "2026-05-31T08:00:00Z",
      "username": "user01",
      "role": "people",
      "available": true
    }
  }
}
```

## POST /api/v1/auth/refresh

刷新 JWT。客户端不需要在请求体传 refresh token，服务端从当前路径 Cookie 中读取 `refresh_token`，校验后签发新的 JWT，并轮换新的 refresh token。

同一个用户同一时刻只会保留一个有效 refresh token；刷新成功后，旧 refresh token 会被吊销，只能使用新 Cookie 中的 refresh token 继续刷新。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "user": {
      "uuid": "318889277755396097",
      "create_time": "2026-05-31T08:00:00Z",
      "username": "user01",
      "role": "people",
      "available": true
    },
    "token": "new-jwt-token",
    "expires_at": "2026-05-31T08:30:00Z",
    "expires_in": 1800
  }
}
```

## POST /api/v1/auth/logout

退出登录，吊销当前 refresh token。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {}
}
```

## GET /api/v1/users/me

获取当前登录用户信息。

请求头：

```text
Authorization: Bearer <jwt-token>
```

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "user": {
      "uuid": "318889277755396097",
      "create_time": "2026-05-31T08:00:00Z",
      "username": "user01",
      "role": "people",
      "available": true
    }
  }
}
```

## PATCH /api/v1/users/me/password

修改当前用户自己的密码。修改成功后会吊销该用户已有 refresh token。

请求头：

```text
Authorization: Bearer <jwt-token>
```

请求体：

```json
{
  "old_password": "123456",
  "new_password": "abcdef"
}
```

## DELETE /api/v1/users/me

用户注销自己的账号。实际操作是将当前用户的 `available` 设置为 `false`，并吊销已有 refresh token。超级用户不能注销自己。

请求头：

```text
Authorization: Bearer <jwt-token>
```

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {}
}
```

## GET /api/v1/admin/settings/registration

超级用户查看注册开关。

请求头：

```text
Authorization: Bearer <admin-jwt-token>
```

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "enabled": false
  }
}
```

## PUT /api/v1/admin/settings/registration

超级用户开启或关闭注册。

请求体：

```json
{
  "enabled": true
}
```

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "enabled": true
  }
}
```

## POST /api/v1/admin/users

超级用户手动添加普通用户。系统只允许一个超级用户，因此该接口不能创建 `admin`。

请求体：

```json
{
  "username": "user02",
  "password": "123456"
}
```

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "user": {
      "uuid": "318889277755396098",
      "create_time": "2026-05-31T08:00:00Z",
      "username": "user02",
      "role": "people",
      "available": true
    }
  }
}
```

## GET /api/v1/admin/users

超级用户查看用户列表。

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "users": []
  }
}
```

## PATCH /api/v1/admin/users/{uuid}/available

超级用户禁用或启用普通用户。不能禁用超级用户。

请求体：

```json
{
  "available": false
}
```

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "uuid": "318889277755396098",
    "available": false
  }
}
```

## PATCH /api/v1/admin/users/{uuid}/password

超级用户重置普通用户密码。重置成功后会吊销该普通用户已有 refresh token。

请求体：

```json
{
  "new_password": "abcdef"
}
```

响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "uuid": "318889277755396098"
  }
}
```
