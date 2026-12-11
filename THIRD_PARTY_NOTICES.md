# 第三方资源和许可

本项目作为 Dev-C++ 5.11 界面复刻，采用 GPL-2.0 分发。第三方库依各自许可分发，许可全文保存在 `licenses/`，并随构建复制到 `dist/licenses/`。

| 资源 | 版本/来源 | 许可 |
| --- | --- | --- |
| Orwell Dev-C++ newlook 图标、程序图标 | `fafedd1f9170a8ea1a847daeef7e610c61673e91`（最终 5.11 提交） | GPL-2.0；保留 `Dev-Cpp-GPL-2.0.txt` |
| React / React DOM | 19.3.1 | MIT |
| Monaco Editor / Codicons | 0.58.0 | MIT；附 ThirdPartyNotices |
| xterm.js / FitAddon | 6.0.0 / 0.11.0 | MIT |
| browser_wasi_shim | 0.4.2 | MIT 或 Apache-2.0 |
| browsercc JavaScript 集成和构建脚本 | 0.1.1 | MIT |
| Clang / LLVM / LLD | LLVM 20.1.2（browsercc 构建） | Apache-2.0 WITH LLVM-exception；含上游保留声明 |
| libc++ / compiler-rt | WASI SDK 25 sysroot 及 Clang 内建运行库 | Apache-2.0 WITH LLVM-exception 及文件内声明 |
| wasi-libc / musl | WASI SDK 25 | Apache-2.0、MIT 和文件内 BSD/其他声明，见 LICENSE 全文 |
| Emscripten glue/runtime | browsercc 的预编译包 | MIT / University of Illinois NCSA，见许可证 |
| Vite、TypeScript、Vitest、Playwright 等开发依赖 | 固定版本见 package.json / pnpm-lock.yaml | 各自 MIT / Apache-2.0 等，不打包为用户程序 |

用户的原始参考截图仅用于本地开发验证，未作为网站 UI 图片加载。字体使用用户系统已安装的 Courier New、宋体、新宋体和等宽回退字体，不重新分发商业字体。

资源再现：`upstream-orwell-5.11/` 保留原版图标素材；网站使用由其转换的 PNG 和原始 ICO；`scripts/prepare-toolchain.mjs` 从固定 npm 版本复制工具链，生成逐文件 SHA-256 清单；`scripts/collect-licenses.mjs` 收集组件许可和对应工具链上游许可。

资源来源：

- https://git.code.sf.net/p/orwelldevcpp/code
- https://github.com/BertalanD/browsercc
- https://github.com/llvm/llvm-project/tree/llvmorg-20.1.2
- https://github.com/WebAssembly/wasi-sdk/tree/wasi-sdk-25
- https://github.com/WebAssembly/wasi-libc
- https://github.com/emscripten-core/emscripten

Dev-C++ 的名称归其原权利人所有。本项目不是原版 Windows 可执行文件，也不声称由原版作者发行。
