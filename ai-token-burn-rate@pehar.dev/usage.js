import Clutter from 'gi://Clutter';
import St from 'gi://St';

import {burnRate, historySeries, money, providerUsage, tokens, unpricedModels} from './report.js';

const CHART_HEIGHT = 48;
const METRICS = [
    {field: 'cost', title: 'Cost', color: '#e5a03b', format: money},
    {field: 'tokens', title: 'Tokens', color: '#4c8ef7', format: tokens},
];

function tile(title, usage) {
    const box = new St.BoxLayout({x_expand: true});
    // Set on the layout manager: GNOME 51 dropped `vertical`, and 45 to 47 lack `orientation`.
    box.layout_manager.orientation = Clutter.Orientation.VERTICAL;
    box.add_child(new St.Label({text: title}));
    box.add_child(new St.Label({text: money(usage ? usage.totalCost : 0), style: 'font-size: 20px; font-weight: bold;'}));
    box.add_child(new St.Label({text: `${tokens(usage ? usage.totalTokens : 0)} tokens`}));
    return box;
}

function toggle(selected, onMetric) {
    const row = new St.BoxLayout({style: 'spacing: 8px; padding: 8px 12px 4px;'});
    for (const metric of METRICS) {
        const button = new St.Button({style_class: 'button', can_focus: true, label: metric.title});
        if (metric === selected)
            button.add_style_pseudo_class('checked');
        button.connect('clicked', () => onMetric(metric.field));
        row.add_child(button);
    }
    return row;
}

// One column per day; hovering a column puts that day's numbers in the info label.
function chart(history, metric, info) {
    const {field, color, format} = metric;
    const peak = Math.max(0, ...history.map(day => day[field] ?? 0));
    const summary = `Last ${history.length} days  ·  peak ${format(peak)}`;
    info.text = summary;
    const box = new St.BoxLayout({x_expand: true, style: `spacing: ${history.length > 14 ? 2 : 4}px; padding: 0px 12px;`});
    for (const day of history) {
        const value = day[field] ?? 0;
        const column = new St.Bin({
            height: CHART_HEIGHT,
            x_expand: true,
            reactive: true,
            track_hover: true,
            accessible_name: `${day.date}: ${format(day[field])}`,
            child: new St.Widget({
                x_expand: true,
                y_expand: true,
                height: value > 0 ? Math.max(1, Math.round(value / peak * CHART_HEIGHT)) : 0,
                y_align: Clutter.ActorAlign.END,
                style: `background-color: ${color};`,
            }),
        });
        column.connect('notify::hover', () => {
            info.text = column.hover
                ? `${day.date.slice(5)}  ·  ${money(day.cost)}  ·  ${tokens(day.tokens)} tokens`
                : summary;
        });
        box.add_child(column);
    }
    return box;
}

function modelRow(model, peak) {
    const row = new St.BoxLayout({style: 'spacing: 8px; padding: 2px 12px;'});
    row.add_child(new St.Label({text: model.modelName, x_expand: true}));
    row.add_child(new St.Widget({
        width: peak > 0 && model.cost > 0 ? Math.max(1, Math.round(model.cost / peak * 80)) : 0,
        height: 8,
        y_align: Clutter.ActorAlign.CENTER,
        style: 'background-color: #e5a03b;',
    }));
    row.add_child(new St.Label({text: model.missingPricing ? 'no price' : money(model.cost), style: 'min-width: 60px; text-align: right;'}));
    return row;
}

export function usageActors(report, provider, field, days, onMetric, now) {
    const today = providerUsage(report.today, provider);
    const month = providerUsage(report.month, provider);
    const actors = [];

    const tiles = new St.BoxLayout({x_expand: true, style: 'spacing: 16px; padding: 4px 12px;'});
    tiles.add_child(tile('Today', today));
    tiles.add_child(tile('This month', month));
    actors.push(tiles);

    const rate = burnRate(month ? month.totalCost : 0, now);
    if (rate) {
        actors.push(new St.Label({
            text: `~${money(rate.daily)}/day  ·  on track for ${money(rate.projected)} this month`,
            style: 'padding: 4px 12px;',
        }));
    }

    const unpriced = unpricedModels([report.month, ...report.daily], provider);
    if (unpriced.length) {
        actors.push(new St.Label({
            text: `Costs are too low: no price for\n${unpriced.join('\n')}`,
            style: 'padding: 4px 12px; color: #e5a03b;',
        }));
    }

    const history = historySeries(report.daily, provider, now, days);
    const metric = METRICS.find(entry => entry.field === field);
    const info = new St.Label({style: 'padding: 4px 12px;'});
    actors.push(toggle(metric, onMetric), info, chart(history, metric, info));

    const dates = new St.BoxLayout({x_expand: true, style: 'padding: 4px 12px;'});
    dates.add_child(new St.Label({text: history[0].date.slice(5), x_expand: true}));
    dates.add_child(new St.Label({text: 'Today'}));
    actors.push(dates);

    if (history.some(day => day.tokens === null || day.cost === null))
        actors.push(new St.Label({text: 'Some daily values are unavailable.', style: 'padding: 4px 12px;'}));

    const models = [...today?.modelBreakdowns ?? []].sort((a, b) => (b.cost || 0) - (a.cost || 0));
    const peak = Math.max(0, ...models.map(model => model.cost || 0));
    actors.push(...models.map(model => modelRow(model, peak)));
    return actors;
}
