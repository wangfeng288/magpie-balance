window.__ModuleLoader__.load({
  id: '@local/magpie-balance',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    // Layout of this browser half:
    //   1. locale dictionaries (zh, en) and the injected CSS
    //   2. pure view-model helpers (window names, kind/check-in labels, formatting)
    //   3. icon components
    //   4. the useBalance data hook
    //   5. presentational components (WindowRow, AggregateBar, AccountCard, BalanceDialog)
    //   6. BalanceAction: the sidebar trigger + panel, and the slot registration

    const NS = 'magpie-balance'
    const ENDPOINT = 'magpie-balance/api/summary'
    const POLL_MS = 5 * 60 * 1000
    // Percentage thresholds shared by the summary, window bars and low-balance alert.
    const WARN_PCT = 20
    const LOW_ALERT_PCT = 10

    const zh = {
      trigger: '余额',
      openAria: 'Magpie 余额：{summary}',
      title: 'Magpie 余额',
      subtitle: '各账户的可用额度与余额',
      close: '关闭',
      refresh: '刷新',
      refreshing: '刷新中',
      updated: '更新于 {time}',
      accountCount: '{count} 个账户',
      aggregateLabel: '聚合额度',
      aggregateValue: '剩余 {value}%',
      aggregateNoData: '暂无聚合额度',
      aggregateHint: '按各账户最低剩余窗口平均',
      alertTitle: '余额不足',
      alertBody: '聚合额度仅剩 {value}%',
      loading: '正在读取 Magpie…',
      loadingHint: '首次读取通常只需几秒',
      empty: 'Magpie 中还没有账户',
      emptyHint: '在 Magpie 中添加订阅、套餐或密钥后，这里会显示余额。',
      errorTitle: '暂时读不到余额',
      errorUnreachable: '连接不上 Magpie，请确认 Magpie 正在运行。',
      errorTimeout: 'Magpie 响应超时，请稍后重试。',
      errorHttp: 'Magpie 返回了错误（HTTP {status}）。',
      errorInvalid: 'Magpie 返回的数据格式无法识别。',
      errorUnknown: '读取余额时发生未知错误。',
      errorNetwork: '无法连接余额服务，请稍后重试。',
      retry: '重试',
      stale: 'Magpie 暂时不可用，显示上次读取的结果。',
      staleShort: '缓存',
      readError: '无法读取：{message}',
      cachedAsOf: '显示 {time} 的缓存',
      unlimited: '无限',
      remainingPct: '剩余 {value}%',
      currentAmount: '当前 {value}',
      usedUp: '已用尽',
      resetsAt: '重置于 {time}',
      noData: '暂无额度数据',
      zeroBalance: '余额为 0',
      unknownAccount: '未命名账户',
      kindSubscription: '订阅',
      kindPlan: '套餐',
      kindBalance: '密钥余额',
      kindProvider: '渠道',
      kindUnknown: '账户',
      noQuota: '该渠道暂不提供额度接口',
      checkinClaimed: '已领取',
      checkinFailed: '领取失败',
      checkinNone: '不支持',
      checkinFailedTitle: '今日自动领取未成功',
      checkinNoSupportTitle: '该渠道没有自动领取积分',
      checkinIneligible: '未开通',
      checkinIneligibleTitle: '该渠道账号未开通可领取的套餐',
      checkinPending: '待领取',
      checkinPendingTitle: '今日自动领取尚未记录成功',
      checkinOff: '未开启',
      checkinOffTitle: '未开启自动领取；手动领取成功也会在这里显示',
      checkinTodayClaimed: '今日已领取 {credit} 积分',
      checkinTodayDone: '今日已领取',
      checkinTodayNotClaimed: '今日尚未领取成功',
      summaryLoading: '读取中',
      summaryError: '读取失败',
      summaryEmpty: '无账户',
      summaryAccounts: '{count} 个账户',
      summaryLowest: '最低 {value}%',
      summaryBalances: '{count} 个余额',
      summaryEmptyBalance: '有余额为 0',
      summaryPartialError: '{count} 个账户读取失败',
      summaryUsedUp: '有额度用尽',
      summaryUnreadable: '读取失败',
      footer: '数据来自本机 Magpie',
      windowProgress: '{name} 剩余额度',
    }

    const en = {
      trigger: 'Balance',
      openAria: 'Magpie balance: {summary}',
      title: 'Magpie balance',
      subtitle: 'Allowance and balances across your accounts',
      close: 'Close',
      refresh: 'Refresh',
      refreshing: 'Refreshing',
      updated: 'Updated {time}',
      accountCount: '{count} accounts',
      aggregateLabel: 'Aggregate allowance',
      aggregateValue: '{value}% left',
      aggregateNoData: 'No aggregate allowance',
      aggregateHint: "Average of each account's lowest remaining window",
      alertTitle: 'Balance low',
      alertBody: 'Aggregate allowance is down to {value}%',
      loading: 'Reading Magpie…',
      loadingHint: 'The first reading usually takes a few seconds',
      empty: 'No accounts in Magpie yet',
      emptyHint: 'Add a subscription, plan or key in Magpie to see balances here.',
      errorTitle: 'Balance unavailable',
      errorUnreachable: 'Cannot reach Magpie. Make sure Magpie is running.',
      errorTimeout: 'Magpie took too long to answer. Try again shortly.',
      errorHttp: 'Magpie returned an error (HTTP {status}).',
      errorInvalid: "Magpie returned a payload this plugin couldn't read.",
      errorUnknown: 'Something went wrong while reading balances.',
      errorNetwork: 'Cannot reach the balance service. Try again shortly.',
      retry: 'Retry',
      stale: "Magpie is temporarily unavailable; showing the last reading.",
      staleShort: 'Cached',
      readError: "Couldn't read: {message}",
      cachedAsOf: 'Showing reading from {time}',
      unlimited: 'Unlimited',
      remainingPct: '{value}% left',
      currentAmount: 'Current {value}',
      usedUp: 'Used up',
      resetsAt: 'Resets {time}',
      noData: 'No allowance data',
      zeroBalance: 'Balance is 0',
      unknownAccount: 'Unnamed account',
      kindSubscription: 'Subscription',
      kindPlan: 'Plan',
      kindBalance: 'Key balance',
      kindProvider: 'Channel',
      kindUnknown: 'Account',
      noQuota: 'This channel has no balance endpoint',
      checkinClaimed: 'Claimed',
      checkinFailed: 'Claim failed',
      checkinNone: 'No auto',
      checkinFailedTitle: 'Daily auto-claim did not succeed',
      checkinNoSupportTitle: 'This channel has no auto-claim',
      checkinIneligible: 'Not eligible',
      checkinIneligibleTitle: 'This channel account has no claimable plan',
      checkinPending: 'Pending',
      checkinPendingTitle: 'No successful auto-claim recorded today yet',
      checkinOff: 'Off',
      checkinOffTitle: 'Auto-claim is off; a successful manual claim still shows here',
      checkinTodayClaimed: 'Claimed {credit} credits today',
      checkinTodayDone: 'Claimed today',
      checkinTodayNotClaimed: 'Not claimed successfully today',
      summaryLoading: 'Loading',
      summaryError: 'Unavailable',
      summaryEmpty: 'No accounts',
      summaryAccounts: '{count} accounts',
      summaryLowest: 'Lowest {value}%',
      summaryBalances: '{count} balances',
      summaryEmptyBalance: 'A balance is 0',
      summaryPartialError: '{count} accounts unreadable',
      summaryUsedUp: 'Allowance used up',
      summaryUnreadable: 'Unavailable',
      footer: 'Data from your local Magpie',
      windowProgress: '{name} remaining allowance',
    }

    const CSS = `
      .mb-actions {
        position: relative;
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
      }
      .mb-railActions {
        flex: none;
        width: 36px;
        justify-content: center;
      }
      .mb-actions .mb-trigger { flex: 1 1 auto; }
      .mb-trigger {
        display: flex;
        align-items: center;
        gap: 7px;
        width: 100%;
        height: 42px;
        margin: 2px 0 0;
        padding: 0 calc(var(--dsh-sidebar-row-padding, 12px) - var(--dsh-sidebar-paint-inset, 0px));
        box-sizing: border-box;
        border: none;
        border-inline: var(--dsh-sidebar-paint-inset, 0px) solid transparent;
        border-radius: 12px;
        background: transparent;
        background-clip: padding-box;
        color: var(--dsw-alias-label-primary);
        font-family: inherit;
        font-size: 14px;
        line-height: 22px;
        text-align: left;
        cursor: pointer;
        overflow: hidden;
      }
      @media (hover: hover) {
        .mb-trigger:hover { background: var(--dsw-alias-interactive-bg-hover); }
      }
      .mb-trigger:focus-visible {
        outline: 2px solid var(--dsw-alias-brand-primary);
        outline-offset: -2px;
      }
      .mb-triggerIcon {
        position: relative;
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
      }
      .mb-triggerLabel {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      .mb-triggerValue {
        flex: none;
        max-width: 96px;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
        font-variant-numeric: tabular-nums;
      }
      .mb-statusDot {
        position: absolute;
        top: -2px;
        right: -2px;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--dsw-alias-state-idle-primary);
        box-shadow: 0 0 0 2px var(--dsw-specific-sidebar-fill);
      }
      .mb-trigger.mb-rail {
        width: 36px;
        height: 36px;
        margin: 8px 0 0;
        padding: 0;
        justify-content: center;
        border-radius: 12px;
      }
      .mb-rail .mb-triggerLabel,
      .mb-rail .mb-triggerValue { display: none; }
      .mb-tone-ok { color: var(--dsw-alias-state-success-primary); }
      .mb-tone-warn { color: var(--dsw-alias-state-warn-primary); }
      .mb-tone-danger { color: var(--dsw-alias-state-error-primary); }
      .mb-tone-idle { color: var(--dsw-alias-label-secondary); }
      .mb-tone-ok.mb-statusDot { background: var(--dsw-alias-state-success-primary); }
      .mb-tone-warn.mb-statusDot { background: var(--dsw-alias-state-warn-primary); }
      .mb-tone-danger.mb-statusDot { background: var(--dsw-alias-state-error-primary); }
      .mb-tone-idle.mb-statusDot { background: var(--dsw-alias-state-idle-primary); }

      .mb-alert {
        position: absolute;
        left: 0;
        bottom: calc(100% + 10px);
        z-index: 1001;
        display: flex;
        align-items: flex-start;
        gap: 8px;
        width: 100%;
        max-width: 250px;
        padding: 10px 12px;
        box-sizing: border-box;
        border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 38%, transparent);
        border-radius: 12px;
        background: var(--dsw-alias-bg-overlay);
        color: var(--dsw-alias-label-primary);
        box-shadow: var(--dsw-elevation-prominent, 0 12px 40px rgba(0, 0, 0, 0.2));
        pointer-events: none;
        animation: mb-alert-in 160ms ease-out;
      }
      .mb-alert::after {
        content: '';
        position: absolute;
        left: 15px;
        bottom: -5px;
        width: 8px;
        height: 8px;
        background: var(--dsw-alias-bg-overlay);
        border-right: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 38%, transparent);
        border-bottom: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 38%, transparent);
        transform: rotate(45deg);
      }
      .mb-alertIcon {
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        margin-top: 1px;
        color: var(--dsw-alias-state-error-primary);
      }
      .mb-alertTitle {
        color: var(--dsw-alias-state-error-primary);
        font-size: 13px;
        line-height: 18px;
        font-weight: 600;
      }
      .mb-alertBody {
        margin-top: 1px;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
        line-height: 17px;
        font-variant-numeric: tabular-nums;
        overflow-wrap: anywhere;
      }
      @keyframes mb-alert-in {
        from { opacity: 0; transform: translateY(4px); }
        to { opacity: 1; transform: translateY(0); }
      }

      .mb-dialog {
        position: fixed;
        top: auto;
        right: auto;
        bottom: 12px;
        left: 12px;
        z-index: 1000;
        width: min(380px, calc(100vw - 24px));
        max-width: calc(100vw - 24px);
        max-height: min(620px, calc(100vh - 24px));
        margin: 0;
        padding: 0;
        border: 0.5px solid var(--dsw-alias-border-l1);
        border-radius: 14px;
        background: var(--dsw-alias-bg-overlay);
        color: var(--dsw-alias-label-primary);
        box-shadow: var(--dsw-elevation-prominent, 0 12px 40px rgba(0, 0, 0, 0.2));
        overflow: hidden;
        font-family: inherit;
        font-size: 14px;
        line-height: 1.45;
      }
      .mb-panel {
        display: flex;
        flex-direction: column;
        max-height: inherit;
        overflow: hidden;
      }
      .mb-head {
        flex: none;
        padding: 16px 16px 12px;
        border-bottom: 0.5px solid var(--dsw-alias-border-l1);
      }
      .mb-titleRow {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .mb-title {
        flex: 1;
        min-width: 0;
        margin: 0;
        font-size: 16px;
        line-height: 24px;
        font-weight: 600;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      .mb-pill {
        flex: none;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11px;
        line-height: 18px;
        white-space: nowrap;
      }
      .mb-pillDot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: currentColor;
      }
      .mb-iconButton {
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        padding: 0;
        border: none;
        border-radius: 8px;
        background: transparent;
        color: var(--dsw-alias-label-secondary);
        cursor: pointer;
      }
      @media (hover: hover) {
        .mb-iconButton:hover { background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); color: var(--dsw-alias-label-primary); }
      }
      .mb-iconButton:focus-visible,
      .mb-refresh:focus-visible {
        outline: 2px solid var(--dsw-alias-brand-primary);
        outline-offset: -2px;
      }
      .mb-subtitle {
        margin-top: 2px;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
        line-height: 18px;
      }
      .mb-metaRow {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-top: 10px;
      }
      .mb-meta {
        min-width: 0;
        overflow: hidden;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
        line-height: 18px;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }
      .mb-refresh {
        flex: none;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 28px;
        padding: 0 9px;
        border: 0.5px solid var(--dsw-alias-border-l2);
        border-radius: 8px;
        background: transparent;
        color: var(--dsw-alias-label-primary);
        font-family: inherit;
        font-size: 12px;
        line-height: 18px;
        cursor: pointer;
      }
      @media (hover: hover) {
        .mb-refresh:hover { background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); }
      }
      .mb-refresh:disabled { opacity: 0.55; cursor: default; }
      .mb-spin { animation: mb-spin 1s linear infinite; }
      @keyframes mb-spin { to { transform: rotate(360deg); } }
      .mb-body {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-color: var(--dsw-alias-border-l2) transparent;
      }
      .mb-banner {
        display: flex;
        gap: 8px;
        padding: 8px 10px;
        border-radius: 9px;
        font-size: 12px;
        line-height: 18px;
      }
      .mb-banner.mb-warn {
        color: var(--dsw-alias-state-warn-primary);
        background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 9%, transparent);
      }
      .mb-banner.mb-danger {
        color: var(--dsw-alias-state-error-primary);
        background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, transparent);
      }
      .mb-card {
        flex: none;
        padding: 12px;
        border: 0.5px solid var(--dsw-alias-border-l1);
        border-radius: 12px;
        background: var(--dsw-alias-bg-layer-1);
      }
      .mb-cardHead {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px 8px;
      }
      .mb-identity {
        display: flex;
        flex: 0 1 auto;
        align-items: flex-start;
        gap: 8px;
        min-width: 0;
      }
      .mb-avatar {
        flex: none;
        display: grid;
        place-items: center;
        width: 28px;
        height: 28px;
        border-radius: 8px;
        background: color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, transparent);
        color: var(--dsw-alias-brand-primary);
        font-size: 12px;
        line-height: 1;
        font-weight: 600;
      }
      .mb-nameBlock { min-width: 0; }
      .mb-nameRow {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }
      .mb-name {
        min-width: 0;
        margin: 0;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        font-size: 14px;
        line-height: 20px;
        font-weight: 600;
      }
      .mb-kind {
        flex: none;
        padding: 0 6px;
        border-radius: 999px;
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);
        color: var(--dsw-alias-label-secondary);
        font-size: 10px;
        line-height: 16px;
      }
      .mb-checkin {
        flex: none;
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 0 6px;
        border-radius: 999px;
        color: var(--dsw-alias-state-success-primary);
        background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent);
        font-size: 10px;
        line-height: 16px;
        white-space: nowrap;
      }
      .mb-checkinMark {
        font-size: 10px;
        line-height: 1;
        font-weight: 600;
      }
      .mb-checkin.mb-checkin-failed {
        color: var(--dsw-alias-state-error-primary);
        background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
      }
      .mb-checkin.mb-checkin-ineligible {
        color: var(--dsw-alias-state-danger-primary, var(--dsw-alias-state-error-primary));
        background: color-mix(in srgb, var(--dsw-alias-state-danger-primary, var(--dsw-alias-state-error-primary)) 10%, transparent);
      }
      .mb-checkin.mb-checkin-pending {
        color: var(--dsw-alias-state-warning-primary);
        background: color-mix(in srgb, var(--dsw-alias-state-warning-primary) 10%, transparent);
      }
      .mb-checkin.mb-checkin-off {
        color: var(--dsw-alias-label-secondary);
        background: transparent;
        border: 0.5px solid var(--dsw-alias-border-l1);
        line-height: 15px;
      }
      .mb-checkin.mb-checkin-none {
        color: var(--dsw-alias-label-secondary);
        background: transparent;
        border: 0.5px solid var(--dsw-alias-border-l1);
        line-height: 15px;
      }
      .mb-sub {
        margin-top: 1px;
        overflow: hidden;
        color: var(--dsw-alias-label-secondary);
        font-size: 11px;
        line-height: 16px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .mb-balance {
        flex: 0 1 auto;
        min-width: 0;
        max-width: 100%;
        margin-left: auto;
        text-align: right;
        overflow-wrap: anywhere;
        word-break: break-word;
        color: var(--dsw-alias-label-primary);
        font-size: 18px;
        line-height: 24px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }
      .mb-balance.mb-tone-warn { color: var(--dsw-alias-state-warn-primary); }
      .mb-aggregate {
        flex: none;
        padding: 10px 12px;
        border: 0.5px solid var(--dsw-alias-border-l1);
        border-radius: 12px;
        background: var(--dsw-alias-bg-layer-1);
      }
      .mb-aggregateHead {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        font-size: 12px;
        line-height: 18px;
      }
      .mb-aggregateLabel {
        color: var(--dsw-alias-label-secondary);
        font-weight: 500;
      }
      .mb-aggregateValue {
        flex: none;
        font-weight: 600;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }
      .mb-track.mb-aggregateTrack {
        height: 7px;
        margin-top: 7px;
      }
      .mb-aggregateHint {
        margin-top: 5px;
        color: var(--dsw-alias-label-secondary);
        font-size: 11px;
        line-height: 16px;
      }
      .mb-windows {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-top: 10px;
      }
      .mb-window { display: flex; flex-direction: column; gap: 4px; }
      .mb-windowTop {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        font-size: 12px;
        line-height: 17px;
      }
      .mb-windowName {
        min-width: 0;
        overflow: hidden;
        color: var(--dsw-alias-label-secondary);
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      .mb-windowValue {
        flex: none;
        font-weight: 500;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }
      .mb-track {
        height: 5px;
        overflow: hidden;
        border-radius: 999px;
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 10%, transparent);
      }
      .mb-fill {
        display: block;
        height: 100%;
        border-radius: inherit;
        background: currentColor;
        transition: width 180ms ease;
      }
      .mb-fill.mb-tone-ok { background: var(--dsw-alias-state-success-primary); }
      .mb-fill.mb-tone-warn { background: var(--dsw-alias-state-warn-primary); }
      .mb-fill.mb-tone-danger { background: var(--dsw-alias-state-error-primary); }
      .mb-windowMeta {
        color: var(--dsw-alias-label-secondary);
        font-size: 11px;
        line-height: 16px;
        font-variant-numeric: tabular-nums;
      }
      .mb-cardNote {
        margin-top: 8px;
        color: var(--dsw-alias-label-secondary);
        font-size: 11px;
        line-height: 16px;
      }
      .mb-cardNote.mb-tone-warn { color: var(--dsw-alias-state-warn-primary); }
      .mb-cardError {
        margin-top: 8px;
        padding: 6px 8px;
        border-radius: 8px;
        color: var(--dsw-alias-state-error-primary);
        background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);
        font-size: 11px;
        line-height: 16px;
      }
      .mb-loading,
      .mb-empty,
      .mb-errorPanel {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 150px;
        padding: 20px 10px;
        text-align: center;
      }
      .mb-spinner {
        width: 18px;
        height: 18px;
        border: 2px solid color-mix(in srgb, var(--dsw-alias-label-primary) 14%, transparent);
        border-top-color: var(--dsw-alias-brand-primary);
        border-radius: 50%;
        animation: mb-spin 1s linear infinite;
      }
      .mb-loadingTitle,
      .mb-emptyTitle,
      .mb-errorTitle {
        color: var(--dsw-alias-label-primary);
        font-size: 13px;
        line-height: 20px;
        font-weight: 500;
      }
      .mb-loadingHint,
      .mb-emptyHint,
      .mb-errorHint {
        max-width: 260px;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
        line-height: 18px;
      }
      .mb-retry {
        height: 30px;
        padding: 0 12px;
        border: 0.5px solid var(--dsw-alias-border-l2);
        border-radius: 8px;
        background: transparent;
        color: var(--dsw-alias-label-primary);
        font-family: inherit;
        font-size: 12px;
        cursor: pointer;
      }
      @media (hover: hover) {
        .mb-retry:hover { background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); }
      }
      .mb-foot {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 16px;
        border-top: 0.5px solid var(--dsw-alias-border-l1);
        color: var(--dsw-alias-label-secondary);
        font-size: 11px;
        line-height: 16px;
      }
      .mb-footCount { font-variant-numeric: tabular-nums; }
      @media (max-width: 480px) {
        .mb-dialog { left: 8px; right: 8px; bottom: 8px; width: auto; max-width: none; }
      }
      @media (prefers-reduced-motion: reduce) {
        .mb-spin, .mb-spinner { animation: none; }
        .mb-fill { transition: none; }
      }
    `

    // -------------------------------------------------------------------------
    // Pure view-model helpers
    // -------------------------------------------------------------------------
    function translateWindowName(name, t) {
      if (typeof name !== 'string' || name.trim() === '') return t('noData')
      if (typeof document === 'undefined' || !document.documentElement.lang.toLowerCase().startsWith('zh')) {
        return name
      }
      const map = {
        '5 hours': '5 小时',
        'Weekly': '每周',
        'Monthly': '每月',
        'Daily': '每日',
        'Credits': '积分',
        'Extra credits': '额外积分',
        'Total credits': '总积分',
      }
      return map[name] ?? name
    }

    function kindLabel(kind, t) {
      if (kind === 'subscription') return t('kindSubscription')
      if (kind === 'plan') return t('kindPlan')
      if (kind === 'balance') return t('kindBalance')
      if (kind === 'provider') return t('kindProvider')
      return t('kindUnknown')
    }

    function checkinBadge(entry, t) {
      const checkin = entry?.checkin ?? { supported: false, auto: false, today: null }
      if (checkin.supported !== true) {
        return { state: 'none', label: t('checkinNone'), title: t('checkinNoSupportTitle') }
      }
      const outcome = checkin.today?.outcome
      if (outcome === 'claimed' || outcome === 'done') {
        const title = outcome === 'claimed' && typeof checkin.today.credit === 'number'
          ? t('checkinTodayClaimed', { credit: checkin.today.credit })
          : t('checkinTodayDone')
        return { state: 'claimed', label: t('checkinClaimed'), title }
      }
      if (outcome === 'failed') {
        return { state: 'failed', label: t('checkinFailed'), title: t('checkinFailedTitle') }
      }
      if (outcome === 'ineligible') {
        return { state: 'ineligible', label: t('checkinIneligible'), title: t('checkinIneligibleTitle') }
      }
      if (checkin.auto === true) {
        return { state: 'pending', label: t('checkinPending'), title: t('checkinPendingTitle') }
      }
      return { state: 'none', label: t('checkinOff'), title: t('checkinOffTitle') }
    }

    function formatPercent(value) {
      if (!Number.isFinite(value)) return '—'
      const clamped = Math.max(0, Math.min(100, value))
      return Number.isInteger(clamped) ? String(clamped) : clamped.toFixed(1)
    }

    /**
     * The finite 0-100 remaining percentage for a window, or undefined when the
     * window is unlimited, is text-only, or carries a non-finite value.
     */
    function numericRemaining(window) {
      if (window?.unlimited || window?.text) return undefined
      if (typeof window?.remaining !== 'number' || !Number.isFinite(window.remaining)) return undefined
      return Math.max(0, Math.min(100, window.remaining))
    }

    function uiLocale() {
      if (typeof document === 'undefined') return undefined
      return document.documentElement.lang || undefined
    }

    function formatDateTime(value) {
      if (typeof value !== 'string' || value === '') return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return value
      try {
        return new Intl.DateTimeFormat(uiLocale(), {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }).format(date)
      } catch {
        return date.toLocaleString()
      }
    }

    function formatClock(value) {
      if (typeof value !== 'string' || value === '') return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return ''
      const now = new Date()
      const sameDay = date.getFullYear() === now.getFullYear()
        && date.getMonth() === now.getMonth()
        && date.getDate() === now.getDate()
      try {
        return new Intl.DateTimeFormat(uiLocale(), sameDay
          ? { hour: '2-digit', minute: '2-digit', second: '2-digit' }
          : { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' },
        ).format(date)
      } catch {
        return sameDay ? date.toLocaleTimeString() : date.toLocaleString()
      }
    }

    function balanceLooksEmpty(value) {
      if (typeof value !== 'string') return false
      const numeric = Number(value.replace(/[^\d.-]/g, ''))
      return Number.isFinite(numeric) && numeric === 0
    }

    function aggregateQuota(entries) {
      if (!Array.isArray(entries)) return null
      const perAccount = []
      for (const entry of entries) {
        const windows = Array.isArray(entry?.windows) ? entry.windows : []
        let lowest
        for (const window of windows) {
          const remaining = numericRemaining(window)
          if (remaining === undefined) continue
          if (lowest === undefined || remaining < lowest) lowest = remaining
        }
        if (lowest !== undefined) perAccount.push(Math.max(0, Math.min(100, lowest)))
      }
      if (perAccount.length === 0) return null
      return perAccount.reduce((sum, value) => sum + value, 0) / perAccount.length
    }

    function summarize(entries, t) {
      if (!Array.isArray(entries)) return { label: null, tone: 'idle' }
      if (entries.length === 0) return { label: t('summaryEmpty'), tone: 'idle' }

      let lowest
      let hasUnlimited = false
      let errors = 0
      let usedUp = false
      const balances = []

      for (const entry of entries) {
        if (entry?.error) errors += 1
        if (typeof entry?.balance === 'string' && entry.balance.trim() !== '') balances.push(entry.balance)
        const windows = Array.isArray(entry?.windows) ? entry.windows : []
        for (const window of windows) {
          if (window?.unlimited) {
            hasUnlimited = true
            continue
          }
          const remaining = numericRemaining(window)
          if (remaining === undefined) continue
          if (lowest === undefined || remaining < lowest) lowest = remaining
          if (remaining <= 0) usedUp = true
        }
      }

      const emptyBalances = balances.filter(balanceLooksEmpty)
      if (errors === entries.length) return { label: t('summaryUnreadable'), tone: 'danger' }
      if (usedUp) return { label: t('summaryUsedUp'), tone: 'danger' }
      if (lowest !== undefined) {
        return {
          label: t('summaryLowest', { value: formatPercent(lowest) }),
          tone: lowest < WARN_PCT ? 'warn' : 'ok',
        }
      }
      if (emptyBalances.length > 0) return { label: t('summaryEmptyBalance'), tone: 'warn' }
      if (errors > 0) return { label: t('summaryPartialError', { count: errors }), tone: 'warn' }
      if (hasUnlimited) return { label: t('unlimited'), tone: 'ok' }
      if (balances.length === 1) return { label: balances[0], tone: 'ok' }
      if (balances.length > 1) return { label: t('summaryBalances', { count: balances.length }), tone: 'ok' }
      return { label: t('summaryAccounts', { count: entries.length }), tone: 'idle' }
    }

    function errorText(error, t) {
      if (error === undefined || error === null) return t('errorUnknown')
      if (error.code === 'magpie_unreachable') return t('errorUnreachable')
      if (error.code === 'magpie_timeout') return t('errorTimeout')
      if (error.code === 'magpie_http') return t('errorHttp', { status: error.status ?? '?' })
      if (error.code === 'magpie_invalid_response') return t('errorInvalid')
      if (error.code === 'network') return t('errorNetwork')
      if (error.code === 'http') return t('errorInvalid')
      return error.detail || error.message || t('errorUnknown')
    }

    function initials(name) {
      const text = typeof name === 'string' && name.trim() !== '' ? name.trim() : '?'
      return Array.from(text)[0].toUpperCase()
    }

    // -------------------------------------------------------------------------
    // Icons
    // -------------------------------------------------------------------------
    function WalletIcon({ size = 16 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
      },
        h('rect', {
          x: 3.25,
          y: 6.25,
          width: 17.5,
          height: 13.5,
          rx: 3.25,
          stroke: 'currentColor',
          strokeWidth: 1.6,
        }),
        h('path', {
          d: 'M3.75 9.25h13.1a3.4 3.4 0 0 1 3.4 3.4v.6',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
        }),
        h('circle', { cx: 17.1, cy: 14.8, r: 1.45, fill: 'currentColor' }),
      )
    }

    function AlertIcon({ size = 18 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
      },
        h('path', {
          d: 'M12 3.2 22 20.4H2L12 3.2Z',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinejoin: 'round',
        }),
        h('path', {
          d: 'M12 9v5',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinecap: 'round',
        }),
        h('circle', { cx: 12, cy: 17.3, r: 1.05, fill: 'currentColor' }),
      )
    }

    function RefreshIcon({ size = 14, spinning = false }) {
      return h('svg', {
        className: spinning ? 'mb-spin' : undefined,
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
      },
        h('path', {
          d: 'M20 11.2a8.1 8.1 0 1 0 .15 3.5',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
        }),
        h('path', {
          d: 'M20.2 5.6v5.8h-5.8',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
      )
    }

    function CloseIcon({ size = 15 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
      },
        h('path', {
          d: 'M6 6l12 12M18 6L6 18',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
        }),
      )
    }

    // -------------------------------------------------------------------------
    // Data hook
    // -------------------------------------------------------------------------
    function useBalance() {
      const [state, setState] = React.useState({
        status: 'loading',
        data: null,
        error: null,
        stale: false,
        warning: null,
        updatedAt: null,
      })
      const sequence = React.useRef(0)

      const load = React.useCallback(async (refresh) => {
        const id = sequence.current + 1
        sequence.current = id
        setState((previous) => ({
          ...previous,
          status: previous.data === null ? 'loading' : 'refreshing',
          error: null,
        }))
        try {
          const response = await fetch(`${ENDPOINT}?${refresh ? 'refresh=1' : 'kept=1'}`, {
            cache: 'no-store',
            credentials: 'same-origin',
            headers: { accept: 'application/json' },
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || payload === null || payload.ok !== true) {
            const error = new Error(payload?.error ?? `HTTP ${response.status}`)
            error.code = payload?.code ?? 'http'
            error.status = payload?.status ?? response.status
            error.detail = payload?.detail
            throw error
          }
          if (id !== sequence.current) return
          setState({
            status: 'ready',
            data: Array.isArray(payload.data) ? payload.data : [],
            error: null,
            stale: payload.stale === true,
            warning: payload.warning ?? null,
            updatedAt: payload.fetchedAt ?? new Date().toISOString(),
          })
        } catch (error) {
          if (id !== sequence.current) return
          setState((previous) => ({
            ...previous,
            status: previous.data === null ? 'error' : 'stale',
            stale: previous.data !== null,
            error: {
              code: error?.code ?? 'network',
              status: error?.status,
              detail: error?.message ?? String(error),
            },
          }))
        }
      }, [])

      React.useEffect(() => {
        let cancelled = false
        void load(false)
        const timer = window.setInterval(() => {
          if (!cancelled) void load(false)
        }, POLL_MS)
        return () => {
          cancelled = true
          window.clearInterval(timer)
        }
      }, [load])

      const refresh = React.useCallback(() => load(true), [load])
      const reload = React.useCallback(() => load(false), [load])
      return { state, refresh, reload }
    }

    // -------------------------------------------------------------------------
    // Presentational components
    // -------------------------------------------------------------------------
    function WindowRow({ window, entryName, t }) {
      const name = translateWindowName(window?.name, t)
      const remaining = numericRemaining(window)
      const hasNumber = remaining !== undefined
      const tone = window?.unlimited
        ? 'ok'
        : remaining === undefined
          ? 'idle'
          : remaining <= 0
            ? 'danger'
            : remaining < WARN_PCT
              ? 'warn'
              : 'ok'
      const value = window?.unlimited
        ? t('unlimited')
        : hasNumber
          ? remaining <= 0
            ? t('usedUp')
            : t('remainingPct', { value: formatPercent(remaining) })
          : window?.text || window?.display || window?.balance || t('noData')

      return h('div', { className: 'mb-window' },
        h('div', { className: 'mb-windowTop' },
          h('span', { className: 'mb-windowName' }, name),
          h('span', { className: `mb-windowValue mb-tone-${tone}` }, value),
        ),
        hasNumber && !window.unlimited
          ? h('div', {
            className: 'mb-track',
            role: 'progressbar',
            'aria-label': t('windowProgress', { name: `${entryName} · ${name}` }),
            'aria-valuemin': 0,
            'aria-valuemax': 100,
            'aria-valuenow': remaining,
            'aria-valuetext': value,
          }, h('span', {
            className: `mb-fill mb-tone-${tone}`,
            style: { width: `${remaining}%` },
          }))
          : null,
        hasNumber && (window?.display || typeof window?.balance === 'number')
          ? h('div', { className: 'mb-windowMeta' }, t('currentAmount', { value: window.display || window.balance }))
          : null,
        window?.resetsAt || window?.runsOutAt
          ? h('div', { className: 'mb-windowMeta' },
            t('resetsAt', { time: formatDateTime(window.resetsAt ?? window.runsOutAt) }))
          : null,
      )
    }

    function AggregateBar({ aggregate, t }) {
      const tone = aggregate === null
        ? 'idle'
        : aggregate < LOW_ALERT_PCT
          ? 'danger'
          : aggregate < WARN_PCT
            ? 'warn'
            : 'ok'
      const value = aggregate === null
        ? t('aggregateNoData')
        : t('aggregateValue', { value: formatPercent(aggregate) })
      return h('div', { className: 'mb-aggregate' },
        h('div', { className: 'mb-aggregateHead' },
          h('span', { className: 'mb-aggregateLabel', title: t('aggregateHint') }, t('aggregateLabel')),
          h('span', { className: `mb-aggregateValue mb-tone-${tone}` }, value),
        ),
        aggregate !== null
          ? h('div', {
            className: 'mb-track mb-aggregateTrack',
            role: 'progressbar',
            'aria-label': t('aggregateLabel'),
            'aria-valuemin': 0,
            'aria-valuemax': 100,
            'aria-valuenow': aggregate,
            'aria-valuetext': value,
          }, h('span', {
            className: `mb-fill mb-tone-${tone}`,
            style: { width: `${aggregate}%` },
          }))
          : null,
        h('div', { className: 'mb-aggregateHint' }, t('aggregateHint')),
      )
    }

    function AccountCard({ entry, t }) {
      const name = typeof entry?.name === 'string' && entry.name.trim() !== ''
        ? entry.name
        : entry?.provider || t('unknownAccount')
      const subtitle = [entry?.plan, entry?.user]
        .filter((value, index, all) => typeof value === 'string' && value.trim() !== '' && all.indexOf(value) === index)
        .join(' · ')
      const windows = Array.isArray(entry?.windows) ? entry.windows : []
      const hasBalance = typeof entry?.balance === 'string' && entry.balance.trim() !== ''
      const balanceEmpty = hasBalance && balanceLooksEmpty(entry.balance)
      const checkin = checkinBadge(entry, t)

      return h('section', { className: 'mb-card', 'aria-label': name },
        h('div', { className: 'mb-cardHead' },
          h('div', { className: 'mb-identity' },
            h('span', { className: 'mb-avatar', 'aria-hidden': true }, initials(name)),
            h('div', { className: 'mb-nameBlock' },
              h('div', { className: 'mb-nameRow' },
                h('h3', { className: 'mb-name', title: name }, name),
                h('span', { className: 'mb-kind' }, kindLabel(entry?.kind, t)),
                checkin !== null
                  ? h('span', {
                    className: `mb-checkin mb-checkin-${checkin.state}`,
                    title: checkin.title,
                  },
                    checkin.state !== 'none'
                      ? h('span', { className: 'mb-checkinMark', 'aria-hidden': true },
                        checkin.state === 'claimed' ? '✓' : checkin.state === 'pending' ? '…' : '×')
                      : null,
                    checkin.label,
                  )
                  : null,
              ),
              subtitle !== '' ? h('div', { className: 'mb-sub', title: subtitle }, subtitle) : null,
            ),
          ),
          hasBalance && windows.length === 0
            ? h('div', { className: `mb-balance${balanceEmpty ? ' mb-tone-warn' : ''}` }, entry.balance)
            : null,
        ),
        balanceEmpty ? h('div', { className: 'mb-cardNote mb-tone-warn' }, t('zeroBalance')) : null,
        hasBalance && windows.length > 0
          ? h('div', { className: `mb-cardNote${balanceEmpty ? ' mb-tone-warn' : ''}` }, entry.balance)
          : null,
        windows.length > 0
          ? h('div', { className: 'mb-windows' },
            windows.map((window, index) => h(WindowRow, {
              key: `${entry?.provider ?? name}-${index}`,
              window,
              entryName: name,
              t,
            })),
          )
          : !hasBalance && !entry?.error
            ? h('div', { className: 'mb-cardNote' }, entry?.noQuota ? t('noQuota') : t('noData'))
            : null,
        entry?.error
          ? h('div', { className: 'mb-cardError' }, t('readError', { message: String(entry.error) }))
          : null,
        entry?.asOf
          ? h('div', { className: 'mb-cardNote' },
            t('cachedAsOf', { time: formatDateTime(entry.asOf) }),
            entry?.readError ? ` · ${t('readError', { message: String(entry.readError) })}` : '',
          )
          : null,
      )
    }

    // -------------------------------------------------------------------------
    // Panel dialog
    // -------------------------------------------------------------------------
    function BalanceDialog({ open, onClose, state, refresh, t, triggerRef, aggregate }) {
      const ref = React.useRef(null)
      const bodyRef = React.useRef(null)
      const [placement, setPlacement] = React.useState({ bottom: 12, maxHeight: 620 })

      const updatePlacement = React.useCallback(() => {
        const trigger = triggerRef.current
        if (trigger === null) return
        const rect = trigger.getBoundingClientRect()
        setPlacement({
          bottom: Math.max(8, window.innerHeight - rect.top + 8),
          maxHeight: Math.max(220, Math.min(620, rect.top - 16)),
        })
      }, [triggerRef])

      React.useEffect(() => {
        if (!open) return undefined
        updatePlacement()
        const onResize = () => { updatePlacement() }
        window.addEventListener('resize', onResize)
        return () => { window.removeEventListener('resize', onResize) }
      }, [open, updatePlacement])

      const wasOpen = React.useRef(false)
      React.useEffect(() => {
        const dialog = ref.current
        if (dialog === null) return
        if (open && !dialog.open) {
          try {
            dialog.show()
            dialog.focus()
          } catch {
            dialog.setAttribute('open', '')
          }
        } else if (!open && dialog.open) {
          dialog.close()
        }
        // Restore focus to the trigger when the panel closes (never on mount).
        if (!open && wasOpen.current && triggerRef.current !== null) {
          triggerRef.current.focus()
        }
        wasOpen.current = open
      }, [open, triggerRef])

      React.useEffect(() => {
        if (!open) return undefined
        const reset = () => {
          if (bodyRef.current !== null) bodyRef.current.scrollTop = 0
        }
        reset()
        const frame = window.requestAnimationFrame(reset)
        const timer = window.setTimeout(reset, 60)
        return () => {
          window.cancelAnimationFrame(frame)
          window.clearTimeout(timer)
        }
      }, [open])

      React.useEffect(() => {
        if (!open) return undefined
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          onClose()
        }
        const onPointerDown = (event) => {
          const dialog = ref.current
          const trigger = triggerRef.current
          if (dialog === null) return
          if (dialog.contains(event.target)) return
          if (trigger !== null && trigger.contains(event.target)) return
          onClose()
        }
        document.addEventListener('keydown', onKeyDown, true)
        document.addEventListener('pointerdown', onPointerDown, true)
        return () => {
          document.removeEventListener('keydown', onKeyDown, true)
          document.removeEventListener('pointerdown', onPointerDown, true)
        }
      }, [open, onClose, triggerRef])

      const refreshing = state.status === 'refreshing' || state.status === 'loading'
      const entries = Array.isArray(state.data) ? state.data : null
      const summary = summarize(entries, t)
      const footerCount = entries === null ? '' : t('accountCount', { count: entries.length })

      let content
      if (state.status === 'loading' && entries === null) {
        content = h('div', { className: 'mb-loading' },
          h('span', { className: 'mb-spinner', 'aria-hidden': true }),
          h('div', { className: 'mb-loadingTitle' }, t('loading')),
          h('div', { className: 'mb-loadingHint' }, t('loadingHint')),
        )
      } else if (state.status === 'error' && entries === null) {
        content = h('div', { className: 'mb-errorPanel', role: 'alert' },
          h('div', { className: 'mb-errorTitle' }, t('errorTitle')),
          h('div', { className: 'mb-errorHint' }, errorText(state.error, t)),
          h('button', {
            type: 'button',
            className: 'mb-retry',
            onClick: () => { void refresh() },
          }, t('retry')),
        )
      } else if (entries !== null && entries.length === 0) {
        content = h('div', { className: 'mb-empty' },
          h('div', { className: 'mb-emptyTitle' }, t('empty')),
          h('div', { className: 'mb-emptyHint' }, t('emptyHint')),
        )
      } else {
        content = (entries ?? []).map((entry, index) => h(AccountCard, {
          key: `${entry?.provider ?? 'account'}-${index}`,
          entry,
          t,
        }))
      }

      const showBanners = !(state.status === 'error' && entries === null)
      const body = h(React.Fragment, null,
        showBanners && state.stale
          ? h('div', { className: 'mb-banner mb-warn', role: 'status' },
            t('stale'),
            state.warning ? ` — ${state.warning}` : '')
          : null,
        showBanners && state.error
          ? h('div', { className: 'mb-banner mb-danger', role: 'status' }, errorText(state.error, t))
          : null,
        entries !== null ? h(AggregateBar, { aggregate, t }) : null,
        content,
      )

      return h('dialog', {
        ref,
        className: 'mb-dialog',
        'aria-labelledby': 'mb-balance-title',
        tabIndex: -1,
        style: {
          bottom: `${placement.bottom}px`,
          maxHeight: `${placement.maxHeight}px`,
        },
        onCancel: (event) => {
          event.preventDefault()
          onClose()
        },
        onClose,
        onClick: (event) => {
          if (event.target === event.currentTarget) onClose()
        },
      },
        h('div', { className: 'mb-panel' },
          h('div', { className: 'mb-head' },
            h('div', { className: 'mb-titleRow' },
              h('h2', { className: 'mb-title', id: 'mb-balance-title' }, t('title')),
              summary.label !== null
                ? h('span', { className: `mb-pill mb-tone-${summary.tone}` },
                  h('span', { className: 'mb-pillDot', 'aria-hidden': true }),
                  summary.label,
                )
                : null,
              h('button', {
                type: 'button',
                className: 'mb-iconButton',
                'aria-label': t('close'),
                title: t('close'),
                onClick: onClose,
              }, h(CloseIcon)),
            ),
            h('div', { className: 'mb-subtitle' }, t('subtitle')),
            h('div', { className: 'mb-metaRow' },
              h('span', { className: 'mb-meta' },
                state.updatedAt
                  ? t('updated', { time: formatClock(state.updatedAt) })
                  : footerCount,
              ),
              h('button', {
                type: 'button',
                className: 'mb-refresh',
                disabled: refreshing,
                onClick: () => { void refresh() },
              },
                h(RefreshIcon, { spinning: refreshing }),
                refreshing ? t('refreshing') : t('refresh'),
              ),
            ),
          ),
          h('div', { className: 'mb-body', ref: bodyRef }, body),
          h('div', { className: 'mb-foot' },
            h('span', null, t('footer')),
            h('span', { className: 'mb-footCount' }, footerCount),
          ),
        ),
      )
    }

    // -------------------------------------------------------------------------
    // Sidebar trigger + plugin wiring
    // -------------------------------------------------------------------------
    function BalanceAction({ wide, t }) {
      const translate = typeof t === 'function' ? t : (key) => key
      const [open, setOpen] = React.useState(false)
      const [alertVisible, setAlertVisible] = React.useState(false)
      const triggerRef = React.useRef(null)
      const alertTimer = React.useRef(undefined)
      const wasLow = React.useRef(false)
      const { state, refresh, reload } = useBalance()
      const summary = summarize(state.data, translate)
      const aggregate = React.useMemo(() => aggregateQuota(state.data), [state.data])

      React.useEffect(() => {
        if (!open || state.data === null || !state.updatedAt) return
        const updated = new Date(state.updatedAt).getTime()
        if (Number.isFinite(updated) && Date.now() - updated > 60_000) void reload()
      }, [open, reload, state.data, state.updatedAt])

      React.useEffect(() => {
        const low = aggregate !== null && aggregate < LOW_ALERT_PCT
        if (open) {
          if (alertTimer.current !== undefined) {
            window.clearTimeout(alertTimer.current)
            alertTimer.current = undefined
          }
          setAlertVisible(false)
          wasLow.current = low
          return
        }
        if (low && !wasLow.current) {
          wasLow.current = true
          setAlertVisible(true)
          if (alertTimer.current !== undefined) window.clearTimeout(alertTimer.current)
          alertTimer.current = window.setTimeout(() => {
            alertTimer.current = undefined
            setAlertVisible(false)
          }, 10_000)
        } else if (!low) {
          wasLow.current = false
          setAlertVisible(false)
          if (alertTimer.current !== undefined) {
            window.clearTimeout(alertTimer.current)
            alertTimer.current = undefined
          }
        }
      }, [aggregate, open])

      React.useEffect(() => () => {
        if (alertTimer.current !== undefined) window.clearTimeout(alertTimer.current)
      }, [])

      let value = summary.label
      let tone = summary.tone
      const isStale = state.stale || state.status === 'stale'
      if (state.status === 'loading' && state.data === null) {
        value = translate('summaryLoading')
        tone = 'idle'
      } else if (state.status === 'error' && state.data === null) {
        value = translate('summaryError')
        tone = 'danger'
      } else if (isStale && tone !== 'danger') {
        tone = 'warn'
      }

      const accessibleSummary = value ?? translate('summaryLoading')
      return h(React.Fragment, null,
        h('style', { key: 'magpie-balance-style' }, CSS),
        h('div', { className: `mb-actions${wide ? '' : ' mb-railActions'}` },
          h('button', {
            ref: triggerRef,
            type: 'button',
            className: `mb-trigger${wide ? '' : ' mb-rail'}`,
            'aria-haspopup': 'dialog',
            'aria-expanded': open,
            'aria-label': translate('openAria', { summary: accessibleSummary }),
            title: isStale ? translate('stale') : `${translate('trigger')} · ${accessibleSummary}`,
            onClick: () => {
              // Clear any low-balance alert before (un)opening the panel.
              setAlertVisible(false)
              setOpen((current) => !current)
            },
          },
            h('span', { className: 'mb-triggerIcon' },
              h(WalletIcon, { size: wide ? 16 : 18 }),
              h('span', {
                className: `mb-statusDot mb-tone-${tone}`,
                'aria-hidden': true,
              }),
            ),
            h('span', { className: 'mb-triggerLabel' }, translate('trigger')),
            wide ? h('span', { className: 'mb-triggerValue', 'aria-live': 'polite' }, value ?? '') : null,
          ),
          alertVisible && aggregate !== null
            ? h('div', {
              className: 'mb-alert',
              role: 'alert',
              'aria-live': 'assertive',
            },
              h('span', { className: 'mb-alertIcon' }, h(AlertIcon)),
              h('div', null,
                h('div', { className: 'mb-alertTitle' }, translate('alertTitle')),
                h('div', { className: 'mb-alertBody' },
                  translate('alertBody', { value: formatPercent(aggregate) })),
              ),
            )
            : null,
        ),
        h(BalanceDialog, {
          open,
          onClose: () => setOpen(false),
          state,
          refresh,
          t: translate,
          triggerRef,
          aggregate,
        }),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => {
          const disposeZh = ctx.locale.register(NS, 'zh', zh)
          const disposeEn = ctx.locale.register(NS, 'en', en)
          return () => {
            disposeZh()
            disposeEn()
          }
        }, 'magpie-balance: dictionaries')

        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'magpie-balance',
          order: 20,
          locale: NS,
        }, BalanceAction))
      },
    }
  },
})
