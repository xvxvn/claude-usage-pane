import { atom, read, update } from 'claude-code'
import type {
  PaneOpenArgs,
  Register,
  SessionContextUsage,
  SessionRateLimit,
  Timer,
} from 'claude-code'

import type { UsageSnapshot } from '../types'

const PANE = 'usage'
const COMMAND = 'usage-pane'
const REFRESH_MS = 60_000

// Opens in the desktop app's small widget form; the terminal docks it narrow.
const OPEN: PaneOpenArgs = {
  id: PANE,
  title: 'Usage',
  placement: 'widget',
  columns: 32,
  rows: 6,
}

// Change the tag when the snapshot's fields change: it declines what an
// earlier version stored, which outlives a reload.
const snapshot = atom(
  { plugin: 'usage-pane', key: 'snapshot' } as const,
  null as UsageSnapshot | null,
  { shape: 'snapshot-1' },
)

const NAMES: Record<string, string> = {
  five_hour: '5-hour',
  seven_day: 'Weekly',
  spend_limit: 'Spend',
}

function limitName(kind: string): string {
  const name = NAMES[kind]
  if (name) return name
  const words = kind.replace(/_/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function duration(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000))
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const mins = minutes % 60
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${mins}m`
  return `${mins}m`
}

function resetsText(resetsAt: string | undefined, now: number): string | undefined {
  if (!resetsAt) return undefined
  const at = Date.parse(resetsAt)
  if (Number.isNaN(at)) return undefined
  return at <= now ? 'resetting' : `resets ${duration(at - now)}`
}

function tokens(n: number): string {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`
  return `${n}`
}

function levelColor(percent: number): string {
  if (percent >= 90) return 'error'
  if (percent >= 75) return 'warning'
  return 'success'
}

function clamp(percent: number): number {
  return Math.min(100, Math.max(0, percent))
}

function toSnapshot(
  context: SessionContextUsage,
  rateLimits: SessionRateLimit[],
  readAt: number,
): UsageSnapshot {
  return {
    limits: rateLimits.map(({ kind, percentUsed, resetsAt }) => ({
      kind,
      percentUsed,
      resetsAt,
    })),
    contextPercent: context.percent,
    contextTokens: context.tokens,
    contextWindow: context.window,
    readAt,
  }
}

let timer: Timer | undefined

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)

    await $.command.register({
      name: COMMAND,
      description: 'Show your plan usage in a small pane beside the chat',
    })

    const refresh = async () => {
      const { context, rateLimits } = await $.session.usage()
      const now = await $.clock.now()
      await update($, snapshot, () => toSnapshot(context, rateLimits, now))
    }
    await refresh()

    // Re-read once a minute so the reset countdowns stay current.
    timer?.cancel()
    timer = $.clock.every(REFRESH_MS, () => void refresh())

    void $.ui.open(OPEN)

    return started
  })

  on('session.measure', async ($, e, next) => {
    const now = await $.clock.now()
    await update($, snapshot, () => toSnapshot(e.context, e.rateLimits, now))

    return next(e)
  })

  on('command.run', { command: COMMAND }, async $ => {
    const opened = await $.ui
      .open(OPEN)
      .then(() => true)
      .catch(() => false)

    return { text: opened ? 'Usage pane opened.' : "Couldn't open the Usage pane." }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const snap = await read($, snapshot)

    if (!snap) return <Text size="caption" dimColor>Reading usage…</Text>

    const now = await $.clock.now()
    // The widget is a glance: no details, shorter bars.
    const isGlance = e.props.placement === 'widget'
    const barWidth = isGlance ? 6 : 10
    // Space between rows so each bar reads on its own. A text grid has no
    // half line, so the terminal and VS Code get one blank line.
    const isTextGrid = e.surface === 'terminal' || e.surface === 'vscode'
    const rowGap = isTextGrid ? 1 : 'sm'

    const meter = (label: string, percent: number, detail?: string) => (
      <Box flexDirection="row" alignItems="center" gap="xs">
        <Box width={7} flexShrink={0}>
          <Text size="caption">{label}</Text>
        </Box>
        <Box
          flexDirection="row"
          width={barWidth}
          height={1}
          flexShrink={0}
          backgroundColor="subtle"
        >
          <Box
            width={`${Math.round(clamp(percent))}%`}
            height={1}
            backgroundColor={levelColor(percent)}
          />
        </Box>
        <Text size="caption" tabular>{`${Math.round(percent)}%`}</Text>
        {!isGlance && detail !== undefined && (
          <Text size="caption" dimColor wrap="truncate-end">
            {detail}
          </Text>
        )}
      </Box>
    )

    return (
      <Box flexDirection="column" rowGap={rowGap}>
        {snap.limits.map(limit =>
          meter(
            limitName(limit.kind),
            limit.percentUsed,
            resetsText(limit.resetsAt, now),
          ),
        )}
        {snap.contextPercent !== undefined &&
          meter(
            'Chat',
            snap.contextPercent,
            `${tokens(snap.contextTokens ?? 0)}/${tokens(snap.contextWindow)}`,
          )}
        {snap.limits.length === 0 && snap.contextPercent === undefined && (
          <Text size="caption" dimColor>Usage shows after the next reply.</Text>
        )}
      </Box>
    )
  })
}
