# Changelog

## 1.3.1

适配 DSH 0.3.0-rc.1。

### 适配
- 宿主路由改用 WebServer 的 `auth: 'required'` 路由策略鉴权。DSH 0.3.0-rc.1 已不再在 `ctx.connection` 上提供 `requestRejection`，旧调用会让每个请求抛错（面板始终读取失败）。
- 插件清单新增 `engines.dsh: "^0.3.0-rc.1"`，声明本版本面向的 DSH 范围。
- 客户端 `dsh.client.inject` 补上 `@deepseek-ai/dsh-client-ui-slots`，与当前插槽服务所需的依赖对齐。
- 测试改为断言路由声明 `auth: 'required'`，并移除对已删除 `requestRejection` 的桩实现。

## 1.3.0

本次为结构重构并修复审查（Kimi K3.1 Pro）指出的问题，用户可见行为基本不变。

### 重构
- 宿主端 `index.js` 拆分为 `lib/` 下的职责模块：`constants`、`errors`、`util`、`config`、`gateway`、`quotas`、`summary`，入口只负责注册路由。
- 客户端 `client.js` 按「词典 / 纯函数 / 图标 / 数据钩子 / 展示组件 / 侧栏动作」分区整理，抽出百分比阈值常量，去掉未使用的 `dialog::backdrop` 死代码。
- 统一 JSDoc 注释，命名更一致。

### 安全
- 默认只接受 loopback 网关（localhost / 127.0.0.1 / ::1）；远程网关需显式 `MAGPIE_ALLOW_REMOTE=1`。
- 网关探测请求不携带凭据；额度请求拒绝重定向，并在发送前再做一次 loopback 校验，避免 `MAGPIE_API_KEY` 发往非本机地址。

### 修复
- `readSummary` 增加请求序号与「最后写入者」保护：较慢的 kept 不再覆盖较新的 refresh，旧任务的清理也不会误清仍在执行的新任务。
- 网关缓存按失败的地址失效；解析网关移入 stale 回退的 `try` 内，Magpie 换端口或发现失败时能回退到上次读数。
- `fetchQuotas` 统一 fetch 与响应体读取的传输错误映射（超时→504，不可达→502），不再落成 500。
- 客户端统一用 `Number.isFinite` 过滤 `remaining`（忽略 NaN/Infinity 并 clamp 到 0–100），聚合、摘要与窗口进度共用同一辅助函数；`formatPercent` 对非有限值返回 `—`。
- 领取徽章：待领取显示 `…`，失败/未开通显示 `×`，已领取显示 `✓`。
- 关闭面板时把焦点恢复到触发按钮；stale 提示带出具体失败原因。

### 工程
- 新增 `test/`（Node 内置测试）覆盖宿主路由缓存/刷新/鉴权与客户端领取徽章状态机。
- 新增 `scripts/build.mjs` 生成 tgz 与 SHA-256，并校验产物包含 `package.json` 等关键入口。
- 新增 LICENSE、.gitignore、.gitattributes。

## 1.2.3 及更早
历史版本见发行说明。
