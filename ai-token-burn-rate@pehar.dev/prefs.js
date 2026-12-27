// SPDX-FileCopyrightText: 2026 Dinko Pehar
// SPDX-License-Identifier: GPL-2.0-or-later

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {PROVIDERS} from './report.js';

function switchRow(settings, key, title, subtitle = '') {
    const row = new Adw.SwitchRow({title, subtitle});
    settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

function choiceRow(title, labels, values, current, onChange) {
    const row = new Adw.ComboRow({
        title,
        model: Gtk.StringList.new(labels),
        selected: values.indexOf(current),
    });
    row.connect('notify::selected', () => onChange(values[row.selected]));
    return row;
}

function group(properties, rows) {
    const box = new Adw.PreferencesGroup(properties);
    rows.forEach(row => box.add(row));
    return box;
}

export default class AITokenBurnRatePreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage();
        page.add(group({
            title: 'Providers',
            description: 'Hidden providers have no tab and are left out of the panel.',
        }, PROVIDERS.map(provider => switchRow(settings, `show-${provider.toLowerCase()}`, provider))));
        page.add(group({title: 'Panel'}, [
            choiceRow('Label providers with', ['Icons', 'Names', 'Icons and names'], ['icons', 'names', 'both'],
                settings.get_string('panel-label'), value => settings.set_string('panel-label', value)),
            switchRow(settings, 'color-icons', 'Colored provider icons', 'In the panel and the menu tabs'),
            switchRow(settings, 'show-cost', 'Combined cost', "Today's estimated cost across all local usage"),
        ]));
        page.add(group({title: 'Chart'}, [
            choiceRow('Chart days', ['7', '14', '30'], [7, 14, 30],
                settings.get_int('chart-days'), value => settings.set_int('chart-days', value)),
        ]));
        window.add(page);
    }
}
