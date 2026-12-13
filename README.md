<p align="center">
  <img src="docs/social-preview.png" alt="Magpie Balance for DSH · DSH 侧边栏 Magpie 余额插件" width="100%">
</p>

# Magpie 余额 / Magpie Balance

在 DSH 左侧边栏底部、设置按钮上方显示 Magpie 余额概览。
Shows a Magpie balance overview at the bottom of the DSH left sidebar, above Settings.

## 功能 / Features

- 展开侧边栏时显示「余额」以及最低剩余额度或余额摘要；折叠为图标栏时显示钱包图标和状态点。
  Expanded: shows **Balance** with the lowest remaining allowance or a balance summary. Collapsed: a wallet icon with a status dot.
- 点击后打开明细面板，顶部为「聚合额度」条；聚合值按各账户最低剩余窗口的平均值计算。
  Click to open the detail panel with an **aggregate allowance** bar (average of each account's lowest remaining window).
- 聚合额度低于 10% 时，余额图标上弹出「余额不足」提示，10 秒后自动关闭。
  When aggregate allowance drops below 10%, a **Balance low** notice appears above the icon and closes after 10 seconds.
- 每个渠道名后显示今日领取结果：已领取 / 领取失败 / 未开通 / 待领取 / 未开启 / 不支持。
  Each channel shows today's auto-claim result: Claimed / Claim failed / Not eligible / Pending / Off / No auto.
- Magpie 中已添加、但供应商没有公开额度接口的渠道也会列出，并标注「该渠道暂不提供额度接口」。
  Channels configured in Magpie without a public quota endpoint are still listed as "no balance endpoint".
- 逐账户显示剩余额度、密钥余额、使用进度和重置/过期时间；面板内可手动刷新。
  Per-account remaining allowance, key balance, usage progress and reset time; manual refresh inside the panel.

## 数据来源 / Data source

插件只从本机的 Magpie 网关（默认 `http://127.0.0.1:3425`）读取 `/v1/magpie/quotas`，不包含任何遥测，也不会把数据发送到其他服务。
Reads only from the Magpie gateway on this machine (default `http://127.0.0.1:3425`) at `/v1/magpie/quotas`. No telemetry, and data is never sent anywhere else.

出于安全，默认**只接受 loopback 网关**（localhost / 127.0.0.1 / ::1）；网关探测请求不携带凭据，额度请求才会带上 `MAGPIE_API_KEY`。如确需连接远程 Magpie，必须显式设置 `MAGPIE_ALLOW_REMOTE=1`，并自行确认该地址可信。
For safety, only **loopback gateways** (localhost / 127.0.0.1 / ::1) are accepted by default; the discovery probe sends no credentials, and only the quota read carries `MAGPIE_API_KEY`. To use a remote Magpie you must set `MAGPIE_ALLOW_REMOTE=1` explicitly and trust that address.

插件加载后会读取一次 kept 快照，并每 5 分钟轮询 kept 读数；点击「刷新」才会让 Magpie 重新向各供应商读取额度。Magpie 需正在运行。
On load the plugin reads a kept snapshot and then polls the kept reading every 5 minutes; **Refresh** makes Magpie re-read every provider. Magpie must be running.

## 配置 / Configuration

均可选，通过环境变量提供：
All optional, provided as environment variables:

| 变量 / Variable | 说明 / Meaning |
| --- | --- |
| `MAGPIE_URL` / `MAGPIE_GATEWAY_URL` | 显式指定网关地址 / explicit gateway URL |
| `MAGPIE_API_KEY` | 网关需要鉴权时使用的 Bearer token / Bearer token if the gateway requires auth |
| `MAGPIE_CONFIG_DIR` | Magpie 配置目录，默认 `~/.config/magpie` / Magpie config dir |
| `MAGPIE_ALLOW_REMOTE` | 设为 `1` 才允许非 loopback 网关 / set to `1` to allow a non-loopback gateway |

若未设置 `MAGPIE_URL`，插件会依次探测 `~/.config/magpie/gateway.json`、`%APPDATA%/magpie/gateway.json` 与默认地址，并只使用其中的 loopback 地址。
When `MAGPIE_URL` is unset, the plugin probes `~/.config/magpie/gateway.json`, `%APPDATA%/magpie/gateway.json` and the default address, using only loopback candidates.

## 安装 / Install

在 DSH 的「插件」页使用本地插件包安装，选择 `dist/local-magpie-balance-<version>.tgz`；或解压后选择 `package` 目录。
Install from DSH's Plugins page with the local package `dist/local-magpie-balance-<version>.tgz`, or extract it and pick the `package` directory.

停用或卸载 `Magpie 余额` 即可关闭；插件不会修改 Magpie 的配置或额度。
Disable/uninstall **Magpie Balance** to remove it; it never modifies Magpie's config or quota.

## 开发 / Development

```bash
npm test                 # Node built-in test suite (host route + client badge logic)
node scripts/build.mjs   # produce dist/<tarball> (validated) and its .sha256
```

目录结构 / Layout:

- `index.js` — host 入口，注册同源路由 / host entry, registers the same-origin route
- `lib/` — 宿主端模块：gateway 发现、quota 传输、配置读取、摘要组装 / host modules
- `client.js` — 浏览器端入口（DSH 以单文件方式加载）/ browser entry (loaded as a single file by DSH)
- `test/` — `node:test` 用例 / tests
- `scripts/build.mjs` — 打包脚本（含产物校验）/ packaging script with artifact validation

## 版本 / Version

当前版本见 `package.json`；变更见 [CHANGELOG.md](./CHANGELOG.md)。
See `package.json` for the current version and [CHANGELOG.md](./CHANGELOG.md) for changes.

## 兼容性 / Compatibility

面向 DSH **0.3.0-rc.1**：宿主路由采用 WebServer 的 `auth: 'required'` 策略，早期版本的 `ctx.connection.requestRejection` 已移除；客户端依赖 `@deepseek-ai/dsh-client-ui-sidebar`、`@deepseek-ai/dsh-client-ui-slots` 与 `@deepseek-ai/dsh-client-locale`。
Targets DSH **0.3.0-rc.1**: the Host route uses the WebServer `auth: 'required'` policy (the older `ctx.connection.requestRejection` no longer exists); the client depends on `@deepseek-ai/dsh-client-ui-sidebar`, `@deepseek-ai/dsh-client-ui-slots` and `@deepseek-ai/dsh-client-locale`.

## 许可 / License

MIT，见 [LICENSE](./LICENSE)。
MIT, see [LICENSE](./LICENSE).
