# 静态部署

在本地运行 `pnpm install --frozen-lockfile` 和 `pnpm build`，部署完整 `dist/`，包括 `toolchain/`。可选运行 `python scripts/precompress-dist.py`，为大文件预生成 gzip。

## Docker

默认 Dockerfile 使用固定的 amd64 Nginx 镜像。离线构建前应把这个基础镜像准备好。若使用其他架构的基础镜像，可用 `--build-arg NGINX_BASE=...` 指定经过验证的版本。

```sh
docker build -t devcpp-web:local .
docker compose up -d
```

容器默认只绑定宿主的 `127.0.0.1:18091`。让已有的 HTTPS 反向代理转发到这个地址，不需要给容器单独开公网端口，也不需要数据库或编译后端。

## 普通静态服务

服务根路径须为 `/`。生产域名使用 HTTPS，设置以下响应头，并让 Worker 和工具链从同一域名加载：

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

WASM 资源应返回 `Content-Type: application/wasm`。在浏览器控制台检查 `crossOriginIsolated === true`。换域名或浏览器配置不会迁移本地工作区；需要迁移的话先下载文件，再在新地址打开。
