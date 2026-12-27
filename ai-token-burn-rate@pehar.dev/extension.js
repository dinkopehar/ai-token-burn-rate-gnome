// SPDX-FileCopyrightText: 2026 Dinko Pehar
// SPDX-License-Identifier: GPL-2.0-or-later

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import Clutter from 'gi://Clutter';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {PROVIDERS, countdown, historyStart, localDate, maxedUntil, money, peakUsage, providerQuotas, quotaLabel, readQuotas, readReport, usedText} from './report.js';
import {limitBar, limitColor} from './bar.js';
import {runCommand} from './process.js';
import {usageActors} from './usage.js';

const REFRESH_SECONDS = 300;
const ICON_COLORS = {Codex: '#10a37f', Claude: '#d97757', Antigravity: '#4285f4'};

// What one command last returned. `stop` is set while the command runs.
const newSource = () => ({data: null, error: null, updated: null, stop: null});

export default class AITokenBurnRateExtension extends Extension {
    enable() {
        this._selected = 'Codex';
        this._metric = 'cost';
        this._settings = this.getSettings();
        this._settingsId = this._settings.connect('changed', (_, key) => {
            // A longer chart needs older data than the last report holds.
            if (key === 'chart-days') {
                this._stop(this._report);
                this._refresh();
            }
            this._render();
        });
        this._report = newSource();
        this._quota = newSource();
        this._contentActors = [];
        this._button = new PanelMenu.Button(0.0, 'AI Token Burn Rate', false);
        this._panel = new St.BoxLayout({style_class: 'panel-status-menu-box'});
        this._button.add_child(this._panel);
        this._menuId = this._button.menu.connect('open-state-changed', (_, open) => {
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
        this._stop(this._report);
        this._stop(this._quota);
        this._button.menu.disconnect(this._menuId);
        this._menuId = null;
        this._panel.destroy();
        this._panel = null;
        this._button.destroy();
        this._button = null;
        this._refreshedAt = null;
        this._contentActors = null;
        this._report = null;
        this._quota = null;
        this._selected = null;
        this._metric = null;
    }

    _stop(source) {
        source.stop?.();
        source.stop = null;
    }

    _add(actor) {
        this._contentActors.push(actor);
        this._button.menu.box.add_child(actor);
    }

    _item(text) {
        this._add(new St.Label({text, style: 'padding: 4px 12px;'}));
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
        this._add(box);
    }

    _refresh() {
        this._refreshedAt = Date.now();
        this._load(this._report, [
            'ccusage', 'daily', '--json', '--by-agent', '--sections', 'daily,monthly',
            '--since', historyStart(new Date(), this._settings.get_int('chart-days')),
        ], data => readReport(data, new Date()));
        this._load(this._quota, ['tokscale', 'usage', '--json'], readQuotas);
    }

    _load(source, command, parse) {
        if (source.stop)
            return;
        try {
            source.stop = runCommand(command, (error, stdout) => {
                source.stop = null;
                try {
                    if (error)
                        throw error;
                    source.data = parse(JSON.parse(stdout));
                    source.error = null;
                    source.updated = new Date();
                } catch (_) {
                    source.error = `${command[0]} could not load data`;
                }
                this._render();
            });
        } catch (_) {
            source.error = `${command[0]} could not be started`;
            this._render();
        }
    }

    _providers() {
        return PROVIDERS.filter(provider => this._settings.get_boolean(`show-${provider.toLowerCase()}`));
    }

    _renderPanel() {
        this._panel.destroy_all_children();
        const now = new Date();
        const {data: quotas} = this._quota;
        const {data: report} = this._report;
        for (const provider of this._providers()) {
            const peak = quotas ? peakUsage(quotas, [provider], now) : null;
            const until = quotas ? maxedUntil(quotas, [provider], now) : null;
            const text = until ? countdown(until - now) : peak === null ? '–' : `${peak.toFixed(0)}%`;
            const label = this._settings.get_string('panel-label');
            const color = limitColor(peak);
            if (label !== 'names')
                this._panel.add_child(this._icon(provider, 'system-status-icon'));
            this._panel.add_child(new St.Label({
                text: label === 'icons' ? text : `${provider} ${text}`,
                y_align: Clutter.ActorAlign.CENTER,
                style: `margin-right: 6px;${color ? ` color: ${color};` : ''}`,
            }));
        }
        if (this._settings.get_boolean('show-cost')) {
            const cost = report ? money(report.today ? report.today.totalCost : 0) : '…';
            this._panel.add_child(new St.Label({text: cost, y_align: Clutter.ActorAlign.CENTER}));
        }
        // With everything switched off the menu still needs something to click.
        if (!this._panel.get_n_children()) {
            const file = this.dir.get_child('icons').get_child('burn-rate-symbolic.svg');
            this._panel.add_child(new St.Icon({gicon: new Gio.FileIcon({file}), style_class: 'system-status-icon'}));
        }
    }

    _icon(provider, styleClass) {
        const file = this.dir.get_child('icons').get_child(`${provider.toLowerCase()}-symbolic.svg`);
        const icon = new St.Icon({gicon: new Gio.FileIcon({file}), style_class: styleClass});
        // The icons are symbolic, so they take the text color unless one is set.
        if (this._settings.get_boolean('color-icons'))
            icon.style = `color: ${ICON_COLORS[provider]};`;
        return icon;
    }

    _error({data, error, updated}) {
        if (!error)
            return;
        this._item(error);
        if (data)
            this._item(`Showing data from ${updated.toLocaleString()}`);
    }

    _render() {
        if (!this._button)
            return;
        // A report kept from an earlier day would show the wrong "today".
        if (this._report.data && localDate(this._report.updated) !== localDate(new Date()))
            this._report.data = null;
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
        this._add(row);
        if (Number.isFinite(metric.used_percent))
            this._add(limitBar(metric.used_percent));
        const reset = new Date(metric.resets_at);
        if (metric.resets_at && reset > now)
            this._item(`${indent}Resets in ${countdown(reset - now)}`);
    }

    _quotaSection() {
        this._error(this._quota);
        if (!this._quota.data) {
            if (!this._quota.error)
                this._item('Loading subscription usage…');
            return;
        }
        const quotas = providerQuotas(this._quota.data, this._selected);
        if (!quotas.length) {
            this._item('Quota unavailable. Check login and tokscale usage.');
            return;
        }
        if (!quotas.some(entry => entry.metrics?.length)) {
            this._item('No subscription limits reported.');
            return;
        }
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

    _usageSection() {
        this._error(this._report);
        if (!this._report.data) {
            if (!this._report.error)
                this._item('Loading local usage…');
            return;
        }
        const actors = usageActors(this._report.data, this._selected, this._metric, this._settings.get_int('chart-days'), metric => {
            this._metric = metric;
            this._render();
        }, new Date());
        actors.forEach(actor => this._add(actor));
        this._item('Estimates from list prices · not a bill');
    }
}
