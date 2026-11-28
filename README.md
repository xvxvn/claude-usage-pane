# Usage pane for Claude Code

A small panel beside the chat that shows how much of your Claude plan you've used, at a glance:

- **5-hour** and **Weekly** limits: a short bar and a percentage for each, with a countdown to when it resets
- **Chat**: how full the current conversation's context window is

Each bar turns from green to yellow at 75% and to red at 90%. The panel updates after every reply and refreshes once a minute. In the Claude desktop app it opens in the small widget form; expand it to see the reset countdowns.

Plan limits show on a Claude subscription (Pro, Max, Team, Enterprise). With an API key there are no plan limits, so only the Chat bar appears.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install usage-pane --marketplace xvxvn/claude-usage-pane
```

From a shell:

```bash
claude plugin install usage-pane --marketplace xvxvn/claude-usage-pane
```

Answer `y` to add the marketplace, then press Enter to install at the user scope. The panel opens in every new session from then on.

In the Claude desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `xvxvn/claude-usage-pane`, then **Add plugin**.

## Use

The panel opens by itself when a session starts. If you close it, type `/usage-pane` to bring it back.

To turn it off:

```bash
claude plugin disable usage-pane
```
