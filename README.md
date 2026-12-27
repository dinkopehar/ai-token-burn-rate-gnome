<p align="center"><img src=".github/assets/icon.svg" width="112" height="112" alt=""></p>

<h1 align="center">AI Token Burn Rate</h1>

<p align="center">
  Codex, Claude and Antigravity limits and costs, live in your GNOME panel.<br>
  Know you're burning too fast <em>before</em> you hit the wall.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/GNOME_Shell-45_to_51-4a86cf?logo=gnome&logoColor=white" alt="GNOME Shell 45 to 51">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--2.0--or--later-3da639" alt="GPL-2.0-or-later license"></a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#reading-the-panel">Reading the panel</a> ·
  <a href="#settings">Settings</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="#troubleshooting">Troubleshooting</a>
</p>

<p align="center">
  <img src=".github/assets/demo.webp" alt="Zooming in on the panel, opening the menu, switching between the Codex, Claude and Antigravity tabs, and hovering the token chart">
  <br><sub>Shown with sample data and colored icons turned on.</sub>
</p>

## Features

- **Limits at a glance.** Each provider's most-used limit sits in the panel.
- **Reset times.** Every limit gets a usage bar and a countdown to its reset.
- **Burn rate.** Your average daily cost this month, and where the month will end at that pace.
- **History.** A 7, 14 or 30 day chart of cost or tokens. Hover a day for its numbers.
- **Model breakdown.** Today's cost for each model.
- **Works through failures.** If a refresh fails, the last values stay, marked with the time they were loaded.

## Install

> [!IMPORTANT]
> Install **ccusage** and **Tokscale** before the extension. It gets all its data from them and doesn't install them for you.

**1. Install the required tools** (needs [Node.js](https://nodejs.org))

```sh
npm install -g ccusage tokscale
```

| Tool | Supplies |
| --- | --- |
| [ccusage](https://github.com/ccusage/ccusage) | Tokens and estimated costs, from local logs |
| [Tokscale](https://github.com/junhoyeo/tokscale) | Subscription limits and reset times |

**2. Get the extension**

```sh
git clone https://github.com/dinkopehar/ai-token-burn-rate-gnome
cd ai-token-burn-rate-gnome
glib-compile-schemas --strict "ai-token-burn-rate@pehar.dev/schemas"
mkdir -p ~/.local/share/gnome-shell/extensions
ln -s "$PWD/ai-token-burn-rate@pehar.dev" ~/.local/share/gnome-shell/extensions/
```

**3. Log out and back in**, so GNOME finds it, then turn it on:

```sh
gnome-extensions enable ai-token-burn-rate@pehar.dev
```

Keep the cloned folder: the extension runs from it.

## Reading the panel

<img src=".github/assets/panel.png" width="420" alt="Panel showing Codex at 42%, Claude at 87% in orange, Antigravity resetting in 2h 10m in red, and $14.20 today">

| You see | It means |
| --- | --- |
| `42%` | Share used of the provider's fullest limit |
| `87%` in orange | 80% or more used |
| `96%` in red | 95% or more used |
| `2h 10m` in red | A limit is used up; time until it resets |
| `–` | No limit data |
| `$14.20` | Today's estimated cost across all local usage |

Data refreshes every five minutes, when you open the menu with data over a minute old, and when you click **Refresh now**.

## Settings

Open the menu and choose **Settings**.

| Setting | Options | Default |
| --- | --- | --- |
| Providers | Codex, Claude, Antigravity | All shown |
| Label providers with | Icons, names, or both | Icons |
| Colored provider icons | On or off | Off |
| Combined cost | On or off | On |
| Chart days | 7, 14 or 30 | 14 |

Hiding a provider doesn't remove its usage from the combined cost.

## Privacy

The extension makes no network requests itself. It runs two tools on your machine:

- **ccusage** reads your local logs and downloads model prices. It sends no usage data.
- **Tokscale** uses your existing provider credentials to ask provider services for your limits. It checks every provider enabled in Tokscale, not only the three shown here.

## Good to know

- Costs are estimates from API list prices, not a bill or your subscription price.
- Models without a known price count as $0. The menu names them.
- With several Codex accounts, only the active one is shown.
- For Antigravity, only the Gemini limits are shown, not the Claude and GPT ones.

## Troubleshooting

| Message | Try |
| --- | --- |
| `could not be started` | Check that `ccusage` and `tokscale` are installed. The extension looks in the usual npm, pnpm and Bun folders (`~/.local/bin`, `~/.npm-global/bin`, `~/.local/share/pnpm`, `~/.bun/bin`), then GNOME Shell's own `PATH`, which can differ from your terminal's. If they are somewhere else, link `ccusage`, `tokscale` and `node` into `~/.local/bin`. |
| `ccusage could not load data` | Update ccusage, then run `ccusage daily --json --by-agent --sections daily,monthly`. |
| `tokscale could not load data` | Check your connection, then run `tokscale usage --json`. |
| `Quota unavailable` | Sign in to that provider again, then run `tokscale usage`. |

Commands that take longer than 60 seconds are stopped and reported as failed.

## Development

After changing the code, log out and back in to load it.

```sh
gjs -m tests/report.test.js   # unit tests
gjs -m tests/process.test.js  # runs, stops and times out real commands
gjs -m tests/live-report.js   # checks real ccusage output
gjs -m tests/live-quota.js    # checks real Tokscale output, needs all three providers signed in
```

## Uninstall

```sh
gnome-extensions disable ai-token-burn-rate@pehar.dev
unlink ~/.local/share/gnome-shell/extensions/ai-token-burn-rate@pehar.dev
```

## Credits

Inspired by [CodexBar](https://github.com/steipete/CodexBar) for macOS.

Icons: [Claude](https://github.com/simple-icons/simple-icons/blob/develop/icons/claude.svg) and [Google Gemini](https://github.com/simple-icons/simple-icons/blob/develop/icons/googlegemini.svg) (used for Antigravity) from Simple Icons, and [OpenAI](https://github.com/homarr-labs/dashboard-icons/blob/main/svg/openai.svg) (used for Codex) from Dashboard Icons, under [Apache-2.0](ai-token-burn-rate@pehar.dev/icons/LICENSE-dashboard-icons).

Product names and logos are trademarks of their owners. This project is not affiliated with or endorsed by OpenAI, Anthropic or Google.

## License

[GPL-2.0-or-later](LICENSE). Icons keep their own terms, listed above.
