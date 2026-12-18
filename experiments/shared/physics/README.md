# 离线三维引擎

[kit.min.js](kit.min.js) 提供 Three.js 0.170.0 和 Rapier JS 0.17.3。每次试跑都通过 `StreetKit.freshPhysics()` 新建物理实例。网页可直接用本地文件运行。分发时带上 [Three.js 许可](THREE-LICENSE) 和 [Apache 2.0 许可](APACHE-2.0)。

第二版初始文件与第一版使用同一个 Git 对象。第一版另保留原路径，因为 B01 清单锁定了引擎的文件名、相对路径和 SHA-256。不要在归档目录升级依赖。

基准 SHA-256 为 `d4ae981ccbaaea685febbee68ad19c3a1f5c3f418426db8b3da27e8b1b142ec9`。正常开发、测试和打包都无需安装依赖。只有主动重建这个库时，才在本目录运行以下命令。

```sh
npm install --prefix .local/physics --ignore-scripts --no-audit --no-fund --save-exact @dimforge/rapier3d-compat@0.17.3 three@0.170.0 esbuild@0.25.12
node build.cjs
```

重建会写入本目录的引擎和 Three.js 许可。提交前核对差异，并运行[奇械回归](../../contraptions/README.md#验证)。
