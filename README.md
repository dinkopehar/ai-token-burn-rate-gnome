<p align="center"><img src=".github/assets/icon.svg" width="112" height="112" alt=""></p>

<h1 align="center">AI Token Burn Rate</h1>

<p align="center">
  Codex, Claude and Antigravity limits and costs, live in your GNOME panel.<br>
  Know you're burning too fast <em>before</em> you hit the wall.
</p>

<p align="center">
  <a href="#install"><img src=".github/assets/badge-gnome.svg" alt="GNOME Shell 45 to 51"></a>
</p>

<p align="center">
  <a href="https://extensions.gnome.org/extension/12530/ai-token-burn-rate/"><img src=".github/assets/get-it-on-ego.svg" height="100" alt="Get it on GNOME Extensions"></a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#reading-the-panel">Reading the panel</a> ·
  <a href=".github/docs/settings.md">Settings</a> ·
  <a href=".github/docs/privacy.md">Privacy</a> ·
  <a href=".github/docs/troubleshooting.md">Troubleshooting</a>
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

It also uses `setsid` and `kill`, which most Linux systems already include, to stop those tools and anything they started.

**1. Install the required tools** (needs [Node.js](https://nodejs.org))

```sh
npm install -g ccusage tokscale
```

| Tool | Supplies |
| --- | --- |
| [ccusage](https://github.com/ccusage/ccusage) | Tokens and estimated costs, from local logs |
| [Tokscale](https://github.com/junhoyeo/tokscale) | Subscription limits and reset times |

**2. Install the extension**

Get it from [GNOME Extensions](https://extensions.gnome.org/extension/12530/ai-token-burn-rate/) and turn it on.

If that page isn't available yet, install from source instead.

<details>
<summary><strong>Install from source</strong></summary>

```sh
git clone https://github.com/dinkopehar/ai-token-burn-rate-gnome
cd ai-token-burn-rate-gnome
glib-compile-schemas --strict "ai-token-burn-rate@pehar.dev/schemas"
mkdir -p ~/.local/share/gnome-shell/extensions
ln -s "$PWD/ai-token-burn-rate@pehar.dev" ~/.local/share/gnome-shell/extensions/
```

Log out and back in, so GNOME finds it, then turn it on:

```sh
gnome-extensions enable ai-token-burn-rate@pehar.dev
```

Keep the cloned folder: the extension runs from it.

</details>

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

## More

- [Settings](.github/docs/settings.md): choose providers, panel labels, icon colors and chart length
- [Privacy](.github/docs/privacy.md): what ccusage and Tokscale read and send
- [Good to know](.github/docs/good-to-know.md): how costs are estimated and which accounts are shown
- [Troubleshooting](.github/docs/troubleshooting.md): what each error message means
- [Uninstall](.github/docs/uninstall.md)
- [Development](CONTRIBUTING.md): running the tests

## Credits

Inspired by [CodexBar](https://github.com/steipete/CodexBar) for macOS.

Icons: [Claude](https://github.com/simple-icons/simple-icons/blob/develop/icons/claude.svg) and [Google Gemini](https://github.com/simple-icons/simple-icons/blob/develop/icons/googlegemini.svg) (used for Antigravity) from Simple Icons, and [OpenAI](https://github.com/homarr-labs/dashboard-icons/blob/main/svg/openai.svg) (used for Codex) from Dashboard Icons, under Apache-2.0.

Product names and logos are trademarks of their owners. This project is not affiliated with or endorsed by OpenAI, Anthropic or Google.
