# Dev-C++ Web Edition

一个在浏览器里运行的 C/C++ IDE，界面参考 Orwell Dev-C++ 5.11。无需安装 Windows 编译器，也无需连接在线编译服务。

**[下载 Windows 免安装版（Releases）](https://github.com/XuanFENNN/devcpp-web-edition/releases)** · [部署说明](docs/deployment.md) · [许可证](LICENSE)

## 能做什么

- 用 F9 编译、F10 运行，或用 **Ctrl + Enter** 编译并运行。也可点击工具栏，避免浏览器截获 F11。
- 用 `scanf`、`cin` 逐行输入。运行窗口有 Windows 10 / 11 两种主题，编译错误可以跳到对应行。
- 在浏览器里新建、打开和保存文件。工作区自动保存在 IndexedDB，也可随时下载源文件。清除站点数据会清空本地工作区。
- Clang + LLD 在 Web Worker 中把代码编译成 WASI WebAssembly，再在独立 Worker 中运行。站点只分发静态文件；**你写的代码和程序输入不会上传**。

第一次编译需下载工具链（启用 gzip 预压缩后约 30 MB），随后可复用缓存。支持 C89/C99/C11/C17 和 C++98/11/14/17/20；当前编译活动源文件，可引用工作区头文件，不是可链接多个源文件的 Windows/MinGW 工程。

## Windows 免安装版

在 [GitHub Releases](https://github.com/XuanFENNN/devcpp-web-edition/releases) 下载 Windows x64 免安装包，完整解压后双击 `Start-DevCpp.cmd`。本地启动器只绑定 `127.0.0.1`，编译工具链随包提供，无需 Node.js、无需联网编译。自行构建发行包时，先生成 `dist/`，再用 Go 1.24+ 和 Python 3.11+ 执行 `python portable/package.py --output artifacts/devcpp-windows-x64.zip`。

## 在本地运行

需要 Node.js 22.12+ 和 pnpm。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开终端显示的 localhost 地址。安装脚本会准备锁定版本的浏览器工具链，不需要另装 Clang。

```sh
pnpm test            # 单元测试
pnpm test:e2e        # 浏览器用例，默认用 Microsoft Edge
pnpm build           # 输出静态网站到 dist/
```

若没有 Edge，可安装 Playwright Chromium，并将 `PLAYWRIGHT_CHANNEL` 设置为 `chromium`。

## 仓库结构

| 路径 | 内容 |
| --- | --- |
| `src/` | 编辑器、编译器、运行窗口和本地保存逻辑 |
| `public/` | 界面素材和静态资产；工具链由安装脚本生成 |
| `tests/` | 单元和浏览器测试，不含私人截图 |
| `deploy/` | Nginx 静态站点配置 |
| `upstream-orwell-5.11/` | 原版图标的上游素材，保留出处与许可 |

本项目不是原版 Dev-C++ 的 Windows 安装包。图标和第三方依赖说明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
