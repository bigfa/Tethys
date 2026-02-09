# Tethys

基于 Cloudflare + Next.js 的邀请制 AI 自动抠图 SaaS。

## 项目简介

Tethys 提供面向会员体系的自动抠图能力：

- 邀请码注册（仅管理员可生成）
- 邮箱魔法链接免密登录
- 免费版：每天最多 10 次成功抠图
- Pro 版：不限量（公平使用）+ 服务端历史记录
- 管理员用户管理（角色/状态/套餐/Pro 到期时间）
- 支持队列化的图片处理与邮件投递

## 核心能力

### 认证与权限

- 新用户注册必须携带有效邀请码。
- 已注册用户仅凭邮箱即可登录。
- 魔法链接一次性、短时有效。
- 管理后台 API 与页面按角色鉴权。

### 抠图流程

- 首页使用统一展示区：预览、处理中动画、结果对比都在同一区域。
- 输入方式：点击上传、拖拽上传、剪贴板粘贴、图片 URL 粘贴。
- 展示区限制为 `400x400`，确保体验一致。
- 处理流程支持两种运行方式：
  - 队列模式（`PROCESSING_QUEUE` + 消费者）
  - 内联回退（无队列绑定时自动降级）

### 套餐与计费

- 管理员账号始终视为 Pro。
- 管理员可手动设置用户套餐与 `manualPlanExpiresAt`（手动 Pro 到期时间）。
- 权益判定优先级固定：
  - 管理员强制 Pro > Stripe 生效 Pro > 手动 Pro（未过期）> 免费
- 支持无 Stripe 模式：
  - 前台隐藏 Billing/支付入口
  - 由管理员手动管控套餐

### 历史记录

- 所有已登录用户：都会保留浏览器本地历史，便于查看最近处理结果。
- 免费用户：不保存服务端历史。
- Pro 用户：原图/结果图写入 R2，Dashboard 以原图/结果图缩略图展示并支持下载。

## 技术架构

- 前端/API：Next.js App Router（`app/`）
- 数据库：Cloudflare D1（`DB`）
- 对象存储：Cloudflare R2（`HISTORY`）
- 抠图能力：Cloudflare Images（通过 `IMAGE_PROCESSOR` 服务）
- 异步管道：Cloudflare Queues（`PROCESSING_QUEUE`、`EMAIL_QUEUE`）
- 邮件：Resend（`RESEND_API_KEY`、`EMAIL_FROM`）
- 计费（可选）：Stripe Webhook（`/api/webhooks/stripe`）

## 目录结构

```text
app/                        # 页面与路由处理器
lib/                        # 业务逻辑（auth/billing/queues/storage）
db/                         # D1 schema 与迁移
workers/image-processor/    # 图片处理 Worker
workers/queue-consumers/    # 队列消费者 Worker
specs/001-invite-only-bg-removal/
```

## 快速开始

1. 安装依赖：

```bash
npm install
```

2. 配置环境变量：

```bash
cp .env.example .env.local
```

3. 执行 D1 迁移：

```bash
npx wrangler d1 execute tethys-db --remote --file=db/migrations/0001_initial.sql
npx wrangler d1 execute tethys-db --remote --file=db/migrations/0002_auth_tokens_invite_id.sql
npx wrangler d1 execute tethys-db --remote --file=db/migrations/0003_subscriptions_manual_plan_expires_at.sql
```

4. 部署 Workers：

```bash
npx wrangler deploy --config workers/image-processor/wrangler.toml
npx wrangler deploy --config workers/queue-consumers/wrangler.toml
```

5. 部署 Pages：

```bash
npx @cloudflare/next-on-pages
npx wrangler pages deploy .vercel/output/static --project-name tethys --branch main
```

## Queue 初始化

每个 Cloudflare 账号/环境只需创建一次：

```bash
npx wrangler queues create tethys-processing
npx wrangler queues create tethys-email
```

并确认以下配置已开启：

- `wrangler.toml` 中的 `[[queues.producers]]`
- `workers/queue-consumers/wrangler.toml` 中的 `[[queues.consumers]]`

## 常用命令

```bash
npm run dev
npm run typecheck
npm run lint
npm run test
npm run build
```

## 文档索引

- 英文 README：`README.md`
- 英文变更日志：`CHANGELOG.md`
- 中文变更日志：`CHANGELOG.zh-CN.md`
- 规格文档：`specs/001-invite-only-bg-removal/`
