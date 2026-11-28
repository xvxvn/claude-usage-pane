export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

export type UsageSnapshot = {
  limits: Limit[]
  contextPercent?: number
  contextTokens?: number
  contextWindow: number
  readAt: number
}

declare module 'claude-code' {
  interface PluginState {
    'usage-pane': { snapshot: Shaped<UsageSnapshot | null> }
  }
}
