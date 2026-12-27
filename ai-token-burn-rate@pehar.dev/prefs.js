import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class AITokenBurnRatePreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const group = new Adw.PreferencesGroup({
            title: 'Providers',
            description: 'Hidden providers have no tab and are left out of the panel.',
        });
        for (const provider of ['Codex', 'Claude', 'Antigravity']) {
            const row = new Adw.SwitchRow({title: provider});
            settings.bind(`show-${provider.toLowerCase()}`, row, 'active', Gio.SettingsBindFlags.DEFAULT);
            group.add(row);
        }
        const page = new Adw.PreferencesPage();
        page.add(group);

        const values = ['icons', 'names', 'both'];
        const label = new Adw.ComboRow({
            title: 'Label providers with',
            model: Gtk.StringList.new(['Icons', 'Names', 'Icons and names']),
            selected: values.indexOf(settings.get_string('panel-label')),
        });
        label.connect('notify::selected', () => settings.set_string('panel-label', values[label.selected]));
        const panel = new Adw.PreferencesGroup({title: 'Panel'});
        panel.add(label);
        const color = new Adw.SwitchRow({title: 'Colored provider icons', subtitle: 'In the panel and the menu tabs'});
        settings.bind('color-icons', color, 'active', Gio.SettingsBindFlags.DEFAULT);
        panel.add(color);
        const price = new Adw.SwitchRow({title: 'Combined cost', subtitle: "Today's estimated cost across all local usage"});
        settings.bind('show-cost', price, 'active', Gio.SettingsBindFlags.DEFAULT);
        panel.add(price);
        page.add(panel);

        const days = [7, 14, 30];
        const range = new Adw.ComboRow({
            title: 'Chart days',
            model: Gtk.StringList.new(days.map(String)),
            selected: days.indexOf(settings.get_int('chart-days')),
        });
        range.connect('notify::selected', () => settings.set_int('chart-days', days[range.selected]));
        const chart = new Adw.PreferencesGroup({title: 'Chart'});
        chart.add(range);
        page.add(chart);
        window.add(page);
    }
}
