# 更新日志

本文件记录项目的重要变更。

## [0.1.0] - 2026-02-08

### 新增

- 邀请制认证体系：管理员邀请码 + 邮箱魔法链接登录。
- 首页优先的抠图工作台：预览、处理中、结果对比统一展示区。
- 多输入方式：点击上传、拖拽上传、剪贴板粘贴、图片 URL。
- 免费用户浏览器本地历史记录。
- 队列化异步架构：
  - 图片处理队列（`tethys-processing`）
  - 邮件投递队列（`tethys-email`）
  - 队列消费者 Worker（`tethys-queue-consumers`）
- 队列处理状态查询与下载接口：
  - `GET /api/images/jobs/[jobId]`
  - `GET /api/images/jobs/[jobId]/download`
- 管理后台用户管理增强：
  - 表格化管理界面
  - 手动 Pro 设置与可选到期时间 `manualPlanExpiresAt`
  - 权益优先级固定，管理员强制 Pro
- 无 Stripe 的管理员托管模式：
  - 未配置 Stripe 时隐藏 Billing 入口
  - Webhook 在无 Stripe 配置时安全忽略

### 变更

- 统一展示区尺寸从 `600` 调整为 `400`（宽高上限）。
- 首页和全局布局改为动态会话感知渲染。
- 配额判断改为基于“最终权益”解析结果。

### 基础设施

- 新增 D1 迁移：`0003_subscriptions_manual_plan_expires_at.sql`。
- 更新 Cloudflare queue producer/consumer 绑定。
- 新增队列消费者 Worker 配置与部署路径。

### 备注

- 当队列绑定缺失时，图片处理与邮件仍会自动回退到内联执行。
- 当前生产域名：`rm.wpista.com`。
