# Changelog

## 1.3.0

本次为结构重构，并整理发布工程，不改变用户可见行为。

### 重构
- 宿主端 `index.js` 拆分为 `lib/` 下的职责模块：`constants`、`errors`、`util`、`config`、`gateway`、`quotas`、`summary`，入口只负责注册路由。
- 客户端 `client.js` 按「词典 / 纯函数 / 图标 / 数据钩子 / 展示组件 / 侧栏动作」分区整理，抽出百分比阈值常量，去掉未使用的 `dialog::backdrop` 死代码。
- 统一 JSDoc 注释，命名更一致。

### 修复 / 改进
- stale 提示现在会带出具体的失败原因（此前 `state.warning` 已保存但未渲染）。
- 低额度提示的关闭逻辑移出 React 函数式 setState updater，避免 StrictMode 下的重复更新。

### 工程
- 新增 `test/`（Node 内置测试）覆盖宿主路由缓存/刷新/鉴权与客户端领取徽章状态机。
- 新增 `scripts/build.mjs` 生成 tgz 与 SHA-256。
- 新增 LICENSE、.gitignore、.gitattributes。

## 1.2.3 及更早
见 dist/README.md 版本记录。
