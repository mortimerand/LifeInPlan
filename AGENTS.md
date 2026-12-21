# AGENTS.md

本文件供 AI 编码代理快速了解 LifeInPlan 仓库的结构、命令、业务边界与开发约定。项目文档、界面文案和用户可见错误信息主要使用简体中文（`zh-CN`），新增或修改这些内容时请保持一致。

## 项目概述

LifeInPlan（`lifeinplan`，私有 ESM 单仓库全栈 TypeScript 应用）是一个个人日常计划工具，网站标题统一为“LifeInPlan”。

产品只有两个主区域：

- **日计划**：按固定时段模板生成快照，仅明天可编辑自由文本，当天只能勾选/取消勾选，过去通过归档只读查看。
- **待办**：保存尚未完成的事，支持新增、编辑、手动排序、完成、放弃和恢复；默认展示前 20 条进行中待办（当前视野），其余折叠并显示真实总量。

目标（`goals`）与周期惯例（`routine_rules`）只是待办的来源，不构成独立的管理中心。两者与日计划不建立外键关联，也不同步状态。

### 当前实现范围

- 邮箱注册、登录、退出；随机会话令牌 + HttpOnly Cookie。
- PostgreSQL 持久化，所有业务查询按用户隔离。
- 注册时在单个事务中创建用户设置、默认时段模板及模板时段。
- 日计划仅「今天／明天」：按需生成（含模板时段快照），明天正文保存，今天勾选，过去不补建且仅能通过归档只读查看，后天及更远日期拒绝。
- 普通待办新增、编辑、拖拽与按钮手动排序、完成、放弃、恢复；当前视野分区与折叠区提示；子待办在待办列表中显示所属目标。
- 目标与单层子待办：目标列表、详情、新增、编辑、完成、放弃、恢复；目标结束须确认后级联进行中子待办，恢复时仅级联与目标原结束状态相同的子待办。
- 周期惯例：规则列表与详情、全年具体日期编辑、启用／停用；到期自动生成独立待办实例并显示来源和设定日期，唯一约束保证幂等，生产服务每小时执行生成与失败补生成。
- 归档（archive.list）：聚合过去日计划与已结束待办，支持四类筛选与分页，过去计划只读、已结束待办可恢复。
- 设置：账号信息、当前视野数量修改（settings.get/update）；默认固定时段模板读取与编辑（template.getDefault/updateDefault），支持时间范围、六种颜色、新增、停用和排序，已有时段不可删除，保存时同步更新所有已生成的未来日计划，之后生成的计划使用最新模板；今天和历史计划保持不变。
- 桌面左侧导航 + 日计划／待办双栏主界面；`/backlog` 为独立单栏待办页；移动端单栏 +「日计划／待办」底部主导航，目标、惯例、归档与设置为辅助入口。
- 浅紫背景、白色圆角卡片、紫色主操作的原型视觉，登录、目标、归档与设置页共享同一设计令牌。
- 基础 PWA、Vitest 单元测试、Drizzle 迁移、Docker Compose 部署。

### 尚未实现（勿当作已有功能）

- 登录/注册限流、HTTPS 反向代理配置、数据库备份与恢复演练、原生 App（规划使用 Expo / React Native）。

## 技术栈与运行时架构

- **运行环境**：Node.js 20+（Docker 基础镜像为 `node:20-bookworm-slim`），PostgreSQL 16+（Compose 使用 `postgres:17-alpine`）。
- **前端**：React 19、Vite 7、React Router 7、Tailwind CSS 3、shadcn/ui（New York 风格，基于 Radix UI）、TanStack Query 5、`@trpc/react-query` 11、`superjson`、`sonner`、`lucide-react`、`vite-plugin-pwa`。
- **服务端**：Hono 4、`@hono/node-server`、tRPC 11（Fetch adapter）、Zod 4。
- **数据库**：PostgreSQL + Drizzle ORM（`postgres` 驱动，连接池 `max: 10`）；Drizzle Kit 生成迁移，Drizzle ORM migrator 执行迁移。
- **开发模式**：`npm run dev` 启动 Vite（端口 3000），`@hono/vite-dev-server` 将 `api/boot.ts` 挂载到 `/api/*`，其余路径回退到前端入口。
- **生产模式**：`npm run build` 先执行 `vite build` 输出到 `dist/public`，再用 esbuild 将 `api/boot.ts` 与 `db/migrate.ts` 分别打包为 ESM 的 `dist/boot.js` 和 `dist/migrate.js`；`npm start` 运行 `dist/boot.js`，由 Hono 同时提供 `/api/*` 与 `dist/public` 静态资源（含 SPA fallback）。生产容器迁移执行 `node dist/migrate.js`，运行镜像不包含 `node_modules`。
- **子路径部署**：设置 `BASE_PATH`（如 `/lifeinplan`，默认空表示根路径）后，前端经 Vite `base` 与 `import.meta.env.BASE_URL`（Router `basename`、tRPC 与日志上报地址、PWA manifest）生效，Hono 的 `/api/*` 路由、静态文件 rewrite 与会话 Cookie `Path` 同步加前缀。构建与运行时需保持同一 `BASE_PATH`。
- **可观测性**：`src/lib/logger.ts` 将浏览器日志批量发送到 `/api/log`（`api/lib/clientlog.ts`），与服务端 `api/lib/logger.ts` 一同写入 stdout 和本地日志文件（默认 `/tmp/kimi-logs/app.log`，8 MiB 上限）。`api/lib/requestcontext.ts` 通过 `AsyncLocalStorage` 关联 `X-Request-Id`，`api/lib/scrub.ts` 负责脱敏。

## 目录结构

```text
├─ src/                     React 网页端
│  ├─ components/           业务组件（AppShell、AuthGuard、DailyPlanPanel、BacklogPanel）
│  │  └─ ui/                shadcn/ui 基础组件
│  ├─ pages/                Login.tsx、Home.tsx、Goals.tsx、GoalDetail.tsx、Routines.tsx、RoutineDetail.tsx、Archive.tsx、Settings.tsx、TemplateSettings.tsx、NotFound.tsx
│  ├─ providers/trpc.tsx    tRPC React 客户端与 QueryClient
│  ├─ lib/                  前端日志（logger.ts）与样式工具（utils.ts 的 cn）
│  └─ hooks/                通用 Hook（use-mobile.ts）
├─ api/                     Hono + tRPC 服务端
│  ├─ boot.ts               入口：请求 ID/访问日志中间件、tRPC 挂载、/api/log、错误处理、静态服务
│  ├─ router.ts             根路由 appRouter（ping、auth、goals、backlog、routines、archive、settings、template、plans），导出 AppRouter 类型
│  ├─ middleware.ts         initTRPC、publicQuery、authedQuery
│  ├─ context.ts            从会话 Cookie 解析当前用户
│  ├─ authRouter.ts         注册、登录、退出、me
│  ├─ goalsRouter.ts        目标 list、get、create、update、setStatus（含单向级联事务）
│  ├─ backlogRouter.ts      待办 list、ended、create、update、reorder、setStatus；create 支持 goalId
│  ├─ routinesRouter.ts     惯例 list、get、create、update、setEnabled；具体日期编辑与到期生成
│  ├─ archiveRouter.ts      归档 archive.list（过去日计划 + 已结束待办聚合、筛选、分页）
│  ├─ settingsRouter.ts     设置 get、update（当前视野数量）
│  ├─ templateRouter.ts     默认固定时段模板 getDefault、updateDefault（无删除、事务重排）
│  ├─ plansRouter.ts        日计划 getOrCreate、getByDate、saveFutureContent、setTodaySlotDone
│  ├─ lib/                  环境变量、scrypt 密码、会话、日志与脱敏、静态文件服务
│  └─ queries/              Drizzle 连接（connection.ts）与计划查询（plans.ts）
├─ contracts/               前后端共享契约与纯函数（dates.ts、goals.ts、backlog.ts、archive.ts、templates.ts、types.ts、constants.ts、errors.ts）
├─ db/
│  ├─ schema.ts             Drizzle 数据模型（12 张表）
│  ├─ migrations/           可审查 SQL 迁移
│  ├─ migrate.ts            独立数据库迁移入口（开发经 tsx、生产经 esbuild 运行）
│  ├─ seed.ts               可选开发账号种子脚本
│  └─ relations.ts          关系定义占位（当前为空导出）
├─ deploy/
│  ├─ docker-compose.yml       自带 PostgreSQL 的独立部署
│  ├─ docker-compose.prod.yml  生产部署：复用服务器现有 pg 容器，BASE_PATH=/lifeinplan
│  ├─ nginx-lifeinplan.conf    Nginx 子路径反代片段（合并进现有站点配置）
│  └─ servers.yml              真实服务器地址与凭据（已在 .gitignore 中忽略）
├─ public/icons/            应用与 PWA 图标
└─ docs/                    产品需求说明书.md、开发工作指南.md、更新说明.md（变更记录）、服务器情况.md（生产环境现状与运维）
```

## 常用命令

前置要求：Node.js 20+ 与可访问的 PostgreSQL。

```bash
npm install
cp .env.example .env          # 修改 DATABASE_URL；本地开发可选 db:push
npm run db:migrate            # 执行数据库迁移
npm run dev                   # 开发服务：http://localhost:3000
```

| 命令                  | 说明                                                                        |
| --------------------- | --------------------------------------------------------------------------- |
| `npm run check`       | TypeScript 类型检查（`tsc -b`，覆盖 app、node、server 三套 tsconfig）       |
| `npm run test`        | 运行 Vitest 单元测试（`vitest run`）                                        |
| `npm run lint`        | ESLint 检查                                                                 |
| `npm run format`      | Prettier 全量格式化                                                         |
| `npm run build`       | 构建前端到 `dist/public`，打包服务端和迁移入口到 `dist/`                    |
| `npm start`           | 生产模式启动（脚本使用 POSIX 写法 `NODE_ENV=production node dist/boot.js`） |
| `npm run db:generate` | 修改 `db/schema.ts` 后生成新迁移                                            |
| `npm run db:migrate`  | 应用 `db/migrations` 中的迁移                                               |
| `npm run db:push`     | 开发环境直接同步 schema 到数据库（生产环境勿用）                            |
| `npm run db:seed`     | 使用 `SEED_EMAIL`、`SEED_PASSWORD`（至少 10 位）创建开发账号                |

Docker Compose 启动（根目录 `.env` 需设置 URL 安全的 `POSTGRES_PASSWORD`）：

```bash
docker compose -f deploy/docker-compose.yml up --build
```

Compose 会依次启动 `db`、执行一次性 `migrate` 服务，再启动 `app`（映射 `3000:3000`）。数据库端口不映射到宿主机，数据保存在 `lifeinplan_pgdata` 卷中。

## 代码风格与开发约定

- **格式与语言**：TypeScript 严格模式、ESM。Prettier 配置为双引号、分号、2 空格缩进、LF 换行、行宽 80、尾逗号 `es5`、箭头函数省略单参数括号。部分脚手架文件保留单引号/无分号风格，修改时匹配所在文件，避免无关全量重排。
- **路径别名**：`@/*` → `src/*`，`@contracts/*` → `contracts/*`，`@db/*` → `db/*`（在 `tsconfig*.json`、`vite.config.ts`、`vitest.config.ts` 中同步配置）。前端通过 `import type { AppRouter }` 和 `RouterOutputs` 获取端到端类型。
- **类型推导**：数据库类型优先从 Drizzle schema 推导（`$inferSelect`）；跨端状态、常量和纯函数放在 `contracts/`，不要重复定义。
- **服务端校验与隔离**：
  - 涉及用户数据的 tRPC 接口必须使用 `authedQuery`，所有查询/更新/删除条件都必须带 `ctx.user.id`；绝不接受客户端传入的 `userId`。
  - 所有外部输入使用 Zod 校验；数据库操作使用 Drizzle 类型安全查询，不拼接 SQL 字符串。
  - `api/boot.ts` 中的 `bodyLimit` 只挂在 `/api/trpc/*` 和 `/api/log` 上，不要改成全局中间件（会导致开发服务器无 body 请求报错）。
- **日期处理**：
  - 业务日期（`plan_date`、`due_date`、`scheduled_date`）使用本地 `YYYY-MM-DD` 字符串；`created_at`/`updated_at`/`completed_at`/`abandoned_at` 使用带时区时间戳。
  - 服务端每次计划读写都用 `localDateKey(new Date(), ctx.user.timezone)` 重新计算 `future / today / past` 权限，不信任客户端提交的日期状态。
- **UI 约定**：使用 Tailwind CSS + shadcn/ui；移动端可点击区域不小于 44px；用户正文按纯文本渲染；保存失败要明确提示，禁止用 `localStorage` 冒充服务端保存；待办膨胀不使用红色警告或愧疚性文案。

## 核心业务边界（修改时不可违背）

1. **无删除原则**：目标与待办只有 `active / completed / abandoned` 三种状态，只提供完成、放弃、恢复，不提供删除、清空或滑动删除。
2. **日计划与待办独立**：`daily_slots` 只保存自由文本快照，绝不新增 `goal_id`、`backlog_item_id`、`routine_id` 字段，也不做状态联动或自动结转。
3. **日期写权限**：日计划仅「今天／明天」两个入口。明天可改正文、不可勾选；今天只读正文、只可勾选；过去不补建，只能在归档中只读查看；后天及更远日期（beyond_v1_scope）拒绝创建、编辑与浏览。
4. **当前视野与排序**：按 `sort_order, id` 排序，默认前 20 条为 `visibleItems`，其余为 `remainingItems`，始终返回真实 `activeTotal`；恢复待办时追加到进行中列表末尾。手动排序提交全部进行中 ID，服务端事务内锁定、校验完整性后重编号；只改顺序，不改状态、截止日期或来源。
5. **目标单向级联**：子待办状态变化不反推目标；目标完成/放弃时若存在进行中子待办，须先提示并经用户确认（`confirmActiveChildren`）后在单事务中级联；恢复时只恢复与目标原结束状态相同的子待办，并追加到进行中列表末尾。
6. **模板同步与无删除**：模板已有时段只能编辑或停用，不能通过提交不完整列表删除；修改、排序和新增在单事务中完成，并同步更新所有 `plan_date` 晚于用户当前本地日期的 `daily_slots` 时段结构与颜色，保留继续启用时段已填写的计划正文；之后生成的计划使用最新模板，今天和历史 `daily_slots` 快照不随模板变化。
7. **惯例实例独立与幂等**：惯例只生成 `backlog_items`，不修改日计划或旧实例；`routine_date_id` 唯一约束保证同一日期最多一条实例。新建或重新启用只生成用户本地今天到期的实例，不补全部过去日期；仅生成失败有运行记录的日期可按原日期补生成。已生成日期不能通过编辑规则移除，停用和改名不影响已有实例。

## 测试说明

- 测试框架为 Vitest，Node 环境，配置见 `vitest.config.ts`，匹配 `api/**/*.test.ts` 与 `contracts/**/*.test.ts`。
- 现有测试：`contracts/dates.test.ts`（时区、日期校验、闰年、明天编辑权限与超范围拒绝）、`contracts/backlog.test.ts`（视野边界、拖拽与偏移排序、跨视野及完整 ID 校验）、`contracts/archive.test.ts`（归档合并排序、筛选与分页边界）、`contracts/goals.test.ts`（级联确认、恢复状态与确认文案）、`contracts/templates.test.ts`（时间标签、编辑拆分与无删除校验）、`contracts/routines.test.ts`（日期排序、下一日期、到期与补生成、已生成日期保护）、`api/lib/password.test.ts`（scrypt 哈希与校验）。
- 新增纯业务规则（日期计算、状态转换、视野分区、排序）优先放在 `contracts/` 或独立纯函数中并补充单元测试；修改 schema、接口或权限规则时同步更新迁移、测试和文档。端到端测试（如 Playwright）尚未接入。

## 安全与部署注意事项

- 密码使用 Node.js `crypto.scrypt` 加盐哈希并以 `timingSafeEqual` 校验；会话令牌只保存 SHA-256 哈希，Cookie 设置 `HttpOnly; SameSite=Lax`，生产环境附加 `Secure`。
- 日志（含前端上报日志）必须经过 `scrub.ts` 脱敏，禁止记录真实密码、会话令牌、数据库凭据以及用户计划/待办正文。
- 生产环境的未捕获异常与 tRPC 内部错误只在服务端日志记录细节，向客户端返回通用错误信息。
- `.env`、会话令牌和真实密钥严禁提交到仓库（模板见 `.env.example`）。
- 公网部署前需在反向代理层（Caddy/Nginx）配置 HTTPS，并补充登录/注册限流、数据库定期备份与独立环境恢复演练。
