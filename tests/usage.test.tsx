import { expect, mock, test } from 'claude-code/testing'

const NOW = Date.parse('2026-11-28T10:00:00.000Z')

const pane = (placement: 'dock' | 'widget') =>
  ({
    plugin: 'usage-pane',
    component: 'Pane',
    requestId: 'usage',
    props: {
      title: 'Usage',
      isFocused: false,
      bodyColumns: 32,
      placement,
      scroll: { offset: 0, bodyRows: 6 },
      view: {},
    },
  }) as const

const USAGE = {
  startedAt: NOW,
  context: { tokens: 69_249, window: 1_000_000, percent: 7 },
  rateLimits: [
    { kind: 'five_hour', percentUsed: 2, resetsAt: '2026-11-28T14:47:00.000Z' },
    { kind: 'seven_day', percentUsed: 2.4, resetsAt: '2026-11-30T08:00:00.000Z' },
  ],
}

test('the docked pane shows each meter with its detail, on every surface', async ($, on) => {
  mock.clock(on, { now: NOW })
  on('command.register', () => ({ value: { command: 'usage-pane' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: USAGE }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...pane('dock'), surface })

    expect(await ui.find({ type: 'Text', text: '5-hour' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'resets 4h 47m' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Weekly' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'resets 1d 22h' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Chat' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '7%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '69k/1M' })).toBeDefined()
    await ui.unmount()
  }
})

test('the widget shows percentages without the details', async ($, on) => {
  mock.clock(on, { now: NOW })
  on('command.register', () => ({ value: { command: 'usage-pane' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: USAGE }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...pane('widget'), surface: 'desktop' })

  expect(await ui.find({ type: 'Text', text: '5-hour' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '2%' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /resets/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /1M/ })).toBeUndefined()
  await ui.unmount()
})

test('the pane opens as a widget', async ($, on) => {
  mock.clock(on, { now: NOW })
  let placement: string | undefined
  on('command.register', () => ({ value: { command: 'usage-pane' } }))
  on('ui.open', (_, e) => {
    placement = e.placement
    return { value: { isPlaced: true } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: USAGE }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  expect(placement).toBe('widget')
})

test('before any reading the pane says it is reading', async $ => {
  const ui = await $.ui.mount({ ...pane('dock'), surface: 'desktop' })

  expect((await ui.find({ type: 'Text' }))?.text).toBe('Reading usage…')
  await ui.unmount()
})
