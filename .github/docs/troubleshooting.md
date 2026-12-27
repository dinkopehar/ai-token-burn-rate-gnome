# Troubleshooting

| Message | Try |
| --- | --- |
| `could not be started` | Check that `ccusage` and `tokscale` are installed. The extension looks in the usual npm, pnpm and Bun folders (`~/.local/bin`, `~/.npm-global/bin`, `~/.local/share/pnpm`, `~/.bun/bin`), then GNOME Shell's own `PATH`, which can differ from your terminal's. If they are somewhere else, link `ccusage`, `tokscale` and `node` into `~/.local/bin`. |
| `ccusage could not load data` | Update ccusage, then run `ccusage daily --json --by-agent --sections daily,monthly`. |
| `tokscale could not load data` | Check your connection, then run `tokscale usage --json`. |
| `Quota unavailable` | Sign in to that provider again, then run `tokscale usage`. |

Commands that take longer than 60 seconds are stopped and reported as failed.

If your numbers look off, see [Good to know](good-to-know.md).
