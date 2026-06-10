# AGENTS.md

# 项目说明
本项目是一个面向客户的桌面应用，基于 **Wails + React + TypeScript + MUI + Go** 构建。  
前端负责用户交互和 UI 渲染，后端负责业务逻辑和系统接口。Wails 框架用于连接前端和后端。

> 注意：
> - 后端完整项目位于 `/Users/gjh/Documents/myCode/videoPlayerHub`
> - 后端文档位于 `../videoPlayerHub/docs` 后端文档中有需要的接口文档还有一部分是后段本身的组件文档
> - 本文档只描述前端 Agent 及其调用的后端接口
> - 前端开发者 **不得对后端进行测试或修改**
> - 管理员接口与普通用户接口必须明确区分
> - 必要时可以查阅文档或阅读后端代码确认接口行为，但不进行修改

---

# 架构概览

| Agent | 技术栈 | 职责 |
|------|--------|------|
| 前端 Agent | React + TypeScript + MUI | 渲染 UI、管理状态、处理用户操作、调用后端接口 |
| 后端 Agent | Go (Wails) | 提供前端接口、管理本地文件/数据库/网络、处理系统操作 |

---


> ⚠️ 前端不能测试或修改后端接口行为  
> 如不确定权限或行为，请查阅后段文档，也可以询问我
> - 或阅读后端源码（仅用于理解，不得修改）

---

# 后端项目依赖说明

本项目依赖后端项目：
/Users/gjh/Documents/myCode/videoPlayerHub


开发过程中应优先阅读：

1. `../videoPlayerHub/AGENTS.md`这个可以帮你了解项目是干什么的
2. `../videoPlayerHub/docs/**`
3. 后端源码（仅阅读）

用于了解：

- 系统架构
- 业务流程
- API 定义
- 数据模型
- 权限体系
- 管理员 / 普通用户区分

---

## 允许行为

- 阅读 `AGENTS.md`
- 阅读 `docs` 文档
- 阅读后端源码
- 根据后端实现调整前端逻辑
- 根据后端数据结构生成 TypeScript 类型

---

## 禁止行为

- 修改后端代码
- 提交后端代码变更
- 运行后端测试
- 修改数据库结构
- 修改 API 行为
- 绕过权限系统
- 假设接口存在

对于未明确接口：

1. 优先查阅 `/Users/gjh/Documents/myCode/videoPlayerHub/docs`
2. 再查看后端源码
3. 仍不明确则询问开发者

---

# 开发原则

本仓库为前端仓库。

Agent 职责：

- 实现 UI
- 实现页面逻辑
- 调用后端接口
- 提升用户体验

Agent 不负责：

- 后端设计
- API 设计
- 数据库设计
- 权限设计
- 业务规则设计

后端是唯一事实来源（Source of Truth）。

当理解冲突时：

> 以 `../videoPlayerHub` 后端实现为准  
> 不得为了前端便利修改后端设计

---

# Wails 特殊要求

所有 Go Bindings 视为后端接口：

- 可以调用 wailsjs 生成的方法
- 可以阅读 Go 实现
- 不得修改 Binding 定义
- 不得新增 Go Export 方法
- 不得更改方法签名

如缺少接口：记录需求并等待后端提供。

---

# 通信模式

- 前端 → 后端：Wails JS Binding
- 后端 → 前端：返回数据 / 事件
- 数据格式：JSON
- 权限控制：全部由后端负责

---

# 开发流程

```bash
npm install
go mod tidy
wails dev

---

# 贡献规范

遵循 React + TypeScript + MUI 规范
所有接口必须遵守权限约束
不得修改后端
PR 仅涉及前端