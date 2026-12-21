# LifeInPlan

> plan with living. 写下明天，保留今天。

LifeInPlan 是由“待办”和“日计划”两个主区域组成的个人日常计划工具。本仓库采用单仓库结构，网页端与服务端共享 TypeScript 契约。

## 当前实现范围

这是初始可运行版本，完成了工程准备与日计划垂直切片：

- 邮箱注册、登录、退出，基于随机会话令牌与 HttpOnly Cookie；
- PostgreSQL 持久化，所有业务查询按用户隔离；
- 注册时创建默认固定时段模板；
- 明天及未来日计划生成、编辑与保存；
- 今天计划正文锁定，只允许勾选或取消勾选；
- 过去计划正文与完成状态完全只读，不补建过去计划；
- 普通待办新增、编辑、完成、放弃、恢复；
- 默认显示前 20 条进行中待办，其余折叠并保留真实总量；
- 待办恢复后追加到进行中列表末尾；
- 桌面双栏、移动单栏与“日计划／待办”两个主导航；
- 基础 PWA、单元测试、数据库迁移和 Docker Compose。

目标、周期惯例相关数据表已经按产品指南建立，但其 API 与界面尚未实现。原生 App、手动排序、模板编辑、登录限流、HTTPS、备份恢复演练也不在初始版本的完成范围内。

## 技术栈

- React 19、TypeScript、Vite、Tailwind CSS、shadcn/ui；
- Hono、tRPC、Zod；
- PostgreSQL、Drizzle ORM；
- Vitest、Docker Compose。

## 目录

```text
├─ src/                 React 网页端
│  ├─ components/       日计划、待办与导航组件
│  ├─ pages/            登录、主页面与 404
│  └─ providers/        tRPC 客户端
├─ api/                 Hono + tRPC 服务端
│  ├─ lib/              密码、会话与环境配置
│  └─ queries/          数据库连接与查询
├─ contracts/           跨端状态、日期、常量与纯函数
├─ db/
│  ├─ schema.ts         PostgreSQL 数据模型
│  ├─ migrations/       可审查迁移
│  └─ seed.ts           可选开发账号种子
├─ deploy/              Docker Compose
└─ public/icons/        应用与 PWA 图标
```

## 本地启动

要求：Node.js 20+、PostgreSQL 16+。

1. 安装依赖并准备环境变量：

   ```bash
   npm install
   cp .env.example .env
   ```

2. 修改 `.env` 中的 `DATABASE_URL`，然后执行迁移：

   ```bash
   npm run db:migrate
   ```

3. 启动开发服务：

   ```bash
   npm run dev
   ```

4. 打开 `http://localhost:3000`，注册账号。注册事务会同时创建用户设置和默认时段模板。

如需创建开发账号，也可以设置 `SEED_EMAIL`、`SEED_PASSWORD` 后执行 `npm run db:seed`。不要把真实密码写入仓库。

## Docker Compose

在仓库根目录准备 `.env`：

```dotenv
POSTGRES_PASSWORD=请替换为仅含URL安全字符的随机密码
```

然后运行：

```bash
docker compose -f deploy/docker-compose.yml up --build
```

Compose 会启动 PostgreSQL、先执行迁移，再启动网页与 API。数据库端口不会映射到宿主机；数据保存在 `lifeinplan_pgdata` 卷中。

## 验证命令

```bash
npm run check   # TypeScript 类型检查
npm run test    # 日期权限、视野边界与密码哈希测试
npm run lint    # ESLint
npm run build   # 网页生产构建与服务端、迁移入口 bundle
npm start       # 生产模式启动
```

## 关键业务边界

- `daily_slots` 只保存自由文本，不保存目标、待办或惯例 ID；
- 服务端在每次计划写操作时按用户时区重新计算日期状态；
- 目标与待办只有 `active / completed / abandoned`，业务路由不提供删除；
- 日计划勾选不修改待办，待办状态也不修改日计划；
- 同一用户同一日期只有一份日计划，计划与时段快照在事务中创建；
- 会话 Cookie 在生产模式带 `Secure`，密码使用 Node.js `scrypt` 加盐哈希；
- `.env`、会话令牌与真实凭据均不得提交到仓库。

公开部署前还需在反向代理层配置 HTTPS，并补充登录/注册限流、数据库备份和恢复演练。
