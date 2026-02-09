# 更新日志

本文件记录项目的重要变更。

## [0.1.1] - 2026-02-09

### 修复

- 历史 API 合同对齐：
  - `HistoryItem` schema 显式要求返回 `originalUrl`、`outputUrl`、`downloadUrl`。
- 历史资源路由重构：
  - 抽取了 `GET /api/history/[itemId]/original|output|download` 共用的鉴权/查找/读取/响应逻辑。
  - 移除了响应路径里多余的 `Uint8Array.from(...)` 内存拷贝。
- 本地历史策略清理：
  - `shouldPersistLocalHistoryEntry` 去掉未使用的 `quota` 参数。
  - 去掉 `outputDataUrl` 的空字符串回退，避免出现无效 `<img src=\"\">` 请求。
- UI 细节优化：
  - 错误 toast 颜色改为 CSS 变量（`--toast-error-*`）。
  - Dashboard 历史缩略图改为 `object-fit: contain`，避免裁切主体。
  - 历史输出不可用文案改为用户导向的 `Resubscribe to view output`。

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
