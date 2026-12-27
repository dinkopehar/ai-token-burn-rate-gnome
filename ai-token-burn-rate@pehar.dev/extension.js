import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import Clutter from 'gi://Clutter';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {countdown, historyStart, localDate, maxedUntil, money, peakUsage, providerQuotas, quotaLabel, readReport, usedText} from './report.js';
import {limitBar} from './bar.js';
import {usageActors} from './usage.js';

const PROVIDERS = ['Codex', 'Claude', 'Antigravity'];
const REFRESH_SECONDS = 300;
const TIMEOUT_SECONDS = 60;
const ICON_COLORS = {Codex: '#10a37f', Claude: '#d97757', Antigravity: '#4285f4'};

export default class AITokenBurnRateExtension extends Extension {
    enable() {
        this._selected = 'Codex';
        this._metric = 'cost';
        this._settings = this.getSettings();
        this._settingsId = this._settings.connect('changed', (_, key) => {
            // A longer chart needs older data than the last report holds.
            if (key === 'chart-days')
                this._refresh();
            this._render();
        });
        this._processes = {};
        this._report = null;
        this._quotas = null;
        this._reportError = null;
        this._quotaError = null;
        this._updated = {};
        this._contentActors = [];
        this._button = new PanelMenu.Button(0.0, 'AI Token Burn Rate', false);
        this._panel = new St.BoxLayout({style_class: 'panel-status-menu-box'});
        this._button.add_child(this._panel);
        this._button.menu.connect('open-state-changed', (_, open) => {
            if (open && Date.now() - this._refreshedAt > 60000)
                this._refresh();
        });
        Main.panel.addToStatusArea(this.uuid, this._button);
        this._render();
        this._refresh();
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, REFRESH_SECONDS, () => {
            this._refresh();
            return GLib.SOURCE_CONTINUE;
        });
        this._labelTimer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 60, () => {
            this._renderPanel();
            return GLib.SOURCE_CONTINUE;
        });
    }

    disable() {
        if (this._timer)
            GLib.source_remove(this._timer);
        this._timer = null;
        if (this._labelTimer)
            GLib.source_remove(this._labelTimer);
        this._labelTimer = null;
        this._settings.disconnect(this._settingsId);
        this._settings = null;
        this._settingsId = null;
        for (const kind of Object.keys(this._processes))
            this._stop(kind);
        this._button.destroy();
        this._button = null;
        this._panel = null;
        this._refreshedAt = null;
        this._contentActors = null;
        this._processes = null;
        this._report = null;
        this._quotas = null;
        this._reportError = null;
        this._quotaError = null;
        this._updated = null;
        this._selected = null;
        this._metric = null;
    }

    _stop(kind) {
        const {process, cancellable, timeout} = this._processes[kind];
        delete this._processes[kind];
        if (timeout)
            GLib.source_remove(timeout);
        cancellable.cancel();
        process.force_exit();
    }

    _item(text) {
        const label = new St.Label({text, style: 'padding: 4px 12px;'});
        this._contentActors.push(label);
        this._button.menu.box.add_child(label);
    }

    _separator() {
        this._button.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
    }

    _tabs() {
        const box = new St.BoxLayout({x_expand: true, style: 'spacing: 8px; padding: 4px 12px;'});
        for (const provider of this._providers()) {
            const tab = new St.Button({style_class: 'button', x_expand: true, can_focus: true, accessible_name: provider});
            const content = new St.BoxLayout({x_align: Clutter.ActorAlign.CENTER, style: 'spacing: 6px;'});
            const icon = this._icon(provider, null);
            icon.icon_size = 18;
            content.add_child(icon);
            content.add_child(new St.Label({text: provider, y_align: Clutter.ActorAlign.CENTER}));
            tab.set_child(content);
            if (provider === this._selected)
                tab.add_style_pseudo_class('checked');
            tab.connect('clicked', () => {
                this._selected = provider;
                this._render();
            });
            box.add_child(tab);
        }
        this._contentActors.push(box);
        this._button.menu.box.add_child(box);
    }

    _refresh() {
        this._refreshedAt = Date.now();
        this._run('report', [
            'ccusage', 'daily', '--json', '--by-agent', '--sections', 'daily,monthly',
            '--since', historyStart(new Date(), this._settings.get_int('chart-days')),
        ]);
        this._run('quota', ['tokscale', 'usage', '--json']);
    }

    _run(kind, command) {
        if (this._processes[kind])
            return;
        const home = GLib.get_home_dir();
        const path = [
            `${home}/.local/share/mise/shims`,
            `${home}/.local/share/mise/installs/npm-ccusage/latest/node_modules/.bin`,
            `${home}/.local/share/mise/installs/npm-tokscale/latest/node_modules/.bin`,
            `${home}/.local/share/mise/installs/node/latest/bin`,
            `${home}/.local/bin`,
            GLib.getenv('PATH') || '/usr/local/bin:/usr/bin:/bin',
        ].join(':');
        try {
            const launcher = new Gio.SubprocessLauncher({
                flags: Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE,
            });
            launcher.setenv('PATH', path, true);
            // The launcher looks for the command on GNOME Shell's own PATH, not the one set above.
            const program = path.split(':')
                .map(dir => GLib.build_filenamev([dir, command[0]]))
                .find(file => GLib.file_test(file, GLib.FileTest.IS_EXECUTABLE)) ?? command[0];
            const process = launcher.spawnv([program, ...command.slice(1)]);
            const running = {process, cancellable: new Gio.Cancellable(), timeout: null};
            this._processes[kind] = running;
            // Cancelling also ends the wait when a child of a wrapper script keeps the pipe open.
            running.timeout = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, TIMEOUT_SECONDS, () => {
                running.timeout = null;
                running.cancellable.cancel();
                process.force_exit();
                return GLib.SOURCE_REMOVE;
            });
            process.communicate_utf8_async(null, running.cancellable, (proc, result) => {
                if (this._processes?.[kind] !== running)
                    return;
                if (running.timeout)
                    GLib.source_remove(running.timeout);
                delete this._processes[kind];
                try {
                    const [, stdout] = proc.communicate_utf8_finish(result);
                    if (!proc.get_successful())
                        throw new Error(`${command[0]} failed`);
                    const data = JSON.parse(stdout);
                    if (kind === 'report') {
                        this._report = readReport(data, new Date());
                        this._reportError = null;
                    } else {
                        providerQuotas(data, 'Codex');
                        this._quotas = data;
                        this._quotaError = null;
                    }
                    this._updated[kind] = new Date();
                } catch (_) {
                    this[`_${kind}Error`] = `${command[0]} could not load data`;
                }
                this._render();
            });
        } catch (_) {
            this[`_${kind}Error`] = `${command[0]} could not be started`;
            this._render();
        }
    }

    _providers() {
        return PROVIDERS.filter(provider => this._settings.get_boolean(`show-${provider.toLowerCase()}`));
    }

    _renderPanel() {
        this._panel.destroy_all_children();
        const now = new Date();
        const providers = this._providers();
        for (const provider of providers) {
            const peak = this._quotas ? peakUsage(this._quotas, [provider], now) : null;
            const until = this._quotas ? maxedUntil(this._quotas, [provider], now) : null;
            const text = until ? countdown(until - now) : peak === null ? '–' : `${peak.toFixed(0)}%`;
            const label = this._settings.get_string('panel-label');
            if (label !== 'names')
                this._panel.add_child(this._icon(provider, 'system-status-icon'));
            this._panel.add_child(new St.Label({
                text: label === 'icons' ? text : `${provider} ${text}`,
                y_align: Clutter.ActorAlign.CENTER,
                style: `margin-right: 6px;${peak >= 95 ? ' color: #ff6b6b;' : peak >= 80 ? ' color: #e5a03b;' : ''}`,
            }));
        }
        if (this._settings.get_boolean('show-cost')) {
            const cost = this._report ? money(this._report.today ? this._report.today.totalCost : 0) : '…';
            this._panel.add_child(new St.Label({text: cost, y_align: Clutter.ActorAlign.CENTER}));
        }
        // With everything switched off the menu still needs something to click.
        if (!this._panel.get_n_children())
            this._panel.add_child(new St.Icon({icon_name: 'utilities-system-monitor-symbolic', style_class: 'system-status-icon'}));
    }

    _icon(provider, styleClass) {
        const file = this.dir.get_child('icons').get_child(`${provider.toLowerCase()}-symbolic.svg`);
        const icon = new St.Icon({gicon: new Gio.FileIcon({file}), style_class: styleClass});
        // The icons are symbolic, so they take the text color unless one is set.
        if (this._settings.get_boolean('color-icons'))
            icon.style = `color: ${ICON_COLORS[provider]};`;
        return icon;
    }

    _error(kind, message) {
        if (!message)
            return;
        this._item(message);
        const data = kind === 'quota' ? this._quotas : this._report;
        if (data)
            this._item(`Showing data from ${this._updated[kind].toLocaleString()}`);
    }

    _render() {
        if (!this._button)
            return;
        // A report kept from an earlier day would show the wrong "today".
        if (this._report && localDate(this._updated.report) !== localDate(new Date()))
            this._report = null;
        this._renderPanel();
        for (const actor of this._contentActors)
            actor.destroy();
        this._contentActors = [];
        this._button.menu.removeAll();
        const providers = this._providers();
        if (providers.length && !providers.includes(this._selected))
            this._selected = providers[0];
        if (providers.length) {
            this._tabs();
            this._separator();
            this._quotaSection();
            this._separator();
            this._usageSection();
        } else {
            this._item('All providers are hidden. Turn one on in Settings.');
        }
        this._separator();
        const refresh = new PopupMenu.PopupMenuItem('Refresh now');
        refresh.connect('activate', () => this._refresh());
        this._button.menu.addMenuItem(refresh);
        const settings = new PopupMenu.PopupMenuItem('Settings');
        settings.connect('activate', () => this.openPreferences());
        this._button.menu.addMenuItem(settings);
    }

    _limit(metric, indent) {
        const now = new Date();
        const row = new St.BoxLayout({x_expand: true, style: 'spacing: 16px; padding: 4px 12px 0px;'});
        row.add_child(new St.Label({text: `${indent}${quotaLabel(metric.label)}`, x_expand: true}));
        row.add_child(new St.Label({text: usedText(metric.used_percent)}));
        this._contentActors.push(row);
        this._button.menu.box.add_child(row);
        if (Number.isFinite(metric.used_percent)) {
            const bar = limitBar(metric.used_percent);
            this._contentActors.push(bar);
            this._button.menu.box.add_child(bar);
        }
        const reset = new Date(metric.resets_at);
        if (metric.resets_at && reset > now)
            this._item(`${indent}Resets in ${countdown(reset - now)}`);
    }

    _quotaSection() {
        const quotas = this._quotas && providerQuotas(this._quotas, this._selected);
        this._error('quota', this._quotaError);
        if (this._quotaError && !this._quotas) {
            // Nothing to show besides the error.
        } else if (this._quotas && !quotas.length) {
            this._item('Quota unavailable. Check login and tokscale usage.');
        } else if (!quotas) {
            this._item('Loading subscription usage…');
        } else if (!quotas.some(entry => entry.metrics?.length)) {
            this._item('No subscription limits reported.');
        } else {
            for (const entry of quotas) {
                const label = entry.account?.label;
                const indent = label ? '  ' : '';
                if (label)
                    this._item(label);
                for (const metric of entry.metrics ?? [])
                    this._limit(metric, indent);
            }
            if (quotas.some(entry => entry.freshness?.stale))
                this._item('Quota data is stale.');
        }

    }

    _usageSection() {
        this._error('report', this._reportError);
        if (!this._report) {
            if (!this._reportError)
                this._item('Loading local usage…');
        } else {
            const actors = usageActors(this._report, this._selected, this._metric, this._settings.get_int('chart-days'), metric => {
                this._metric = metric;
                this._render();
            }, new Date());
            for (const actor of actors) {
                this._contentActors.push(actor);
                this._button.menu.box.add_child(actor);
            }
            this._item('Estimates from list prices · not a bill');
        }
    }
}
