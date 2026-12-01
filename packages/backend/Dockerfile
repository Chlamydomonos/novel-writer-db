# syntax=docker/dockerfile:1.7
#
# 后端镜像：HTTP API + MCP 同进程，仅监听容器内 :3000。
# 对外由 nginx 反代（见 docs/deployment.md），本镜像不发布宿主机端口。

# ---------------------------------------------------------------------------
# build stage：编译 TS + 安装全部依赖（含 dev，tsc 需要）
# ---------------------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app

# sqlite3 原生 binding 编译工具链（pnpm-workspace.yaml 已 allowBuilds: sqlite3）
RUN apk add --no-cache python3 make g++ sqlite-dev

RUN corepack enable

# 先 COPY workspace 描述与 lockfile，利于 docker 层缓存
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./

# backend 通过 workspace:* 依赖 @novel-writer/shared，必须一并 COPY 进上下文
COPY packages/shared  ./packages/shared
COPY packages/backend ./packages/backend

RUN pnpm install --frozen-lockfile

# backend 的 tsc 会通过 shared 的 exports 字段读取 dist/*.d.ts，必须先编译 shared
RUN pnpm --filter @novel-writer/shared build
RUN pnpm --filter backend build

# ---------------------------------------------------------------------------
# prod-deps stage：只安装生产依赖（含 native 模块的下载/编译）。
# 工具链只存在于本阶段，不会被 runtime 继承。
# ---------------------------------------------------------------------------
FROM node:22-alpine AS prod-deps
WORKDIR /app

# sqlite3@5.1.7 的 install 脚本是 `prebuild-install || node-gyp rebuild`：
# Alpine(musl) 有官方 napi-v6-linuxmusl-x64 预编译包，通常直接下载即可；
# 网络不可达时回退源码编译，所以构建工具链只留在本阶段。
RUN apk add --no-cache python3 make g++ sqlite-dev

RUN corepack enable

# 只需要 workspace 清单，不需要源码
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages/shared/package.json  ./packages/shared/package.json
COPY packages/backend/package.json ./packages/backend/package.json

RUN pnpm install --frozen-lockfile --prod

# ---------------------------------------------------------------------------
# runtime stage：无编译工具链、无 pnpm，只跑编译产物
# ---------------------------------------------------------------------------
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

# 直接拷入已装好的生产依赖（native 绑定已编译完成）。
# pnpm 的 node_modules 内部是相对符号链接，保持同样的目录结构即可正确解析。
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/packages   ./packages

# 编译产物
COPY --from=build /app/packages/backend/dist ./packages/backend/dist
COPY --from=build /app/packages/shared/dist  ./packages/shared/dist

# SQLite 数据卷挂载点（与 db/sequelize.ts 的 storage: '/data/db.sqlite3' 对齐）
VOLUME ["/data"]

EXPOSE 3000
CMD ["node", "packages/backend/dist/main.js"]
