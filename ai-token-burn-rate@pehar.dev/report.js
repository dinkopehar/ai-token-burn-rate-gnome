// SPDX-FileCopyrightText: 2026 Dinko Pehar
// SPDX-License-Identifier: GPL-2.0-or-later

export const PROVIDERS = ['Codex', 'Claude', 'Antigravity'];

export function localDate(date) {
    const pad = value => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function readReport(data, date) {
    if (!Array.isArray(data.daily) || !Array.isArray(data.monthly))
        throw new Error('Unexpected ccusage output. Update ccusage to a version with unified reports.');

    const day = localDate(date);
    return {
        today: data.daily.find(row => row.period === day) ?? null,
        month: data.monthly.find(row => row.period === day.slice(0, 7)) ?? null,
        daily: data.daily,
    };
}

function historyDate(date, daysAgo) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysAgo, 12);
}

export function historyStart(date, days) {
    const monthStart = `${localDate(date).slice(0, 7)}-01`;
    const chartStart = localDate(historyDate(date, days - 1));
    return chartStart < monthStart ? chartStart : monthStart;
}

// Null marks a value ccusage reported but that can't be used.
const amount = value => Number.isFinite(value) ? Math.max(0, value) : null;

export function historySeries(daily, provider, date, days) {
    const rows = new Map(daily.map(row => [row.period, row]));
    return Array.from({length: days}, (_, index) => {
        const day = localDate(historyDate(date, days - 1 - index));
        const usage = providerUsage(rows.get(day), provider);
        return {
            date: day,
            tokens: usage ? amount(usage.totalTokens) : 0,
            cost: usage ? amount(usage.totalCost) : 0,
        };
    });
}

// Reject malformed output before replacing the last usable quota snapshot.
export function readQuotas(data) {
    const validMetric = metric => typeof metric?.label === 'string' &&
        (metric.used_percent == null || Number.isFinite(metric.used_percent)) &&
        (metric.resets_at == null || typeof metric.resets_at === 'string');
    const validEntry = entry => (entry.account?.label == null || typeof entry.account.label === 'string') &&
        (entry.metrics == null || (Array.isArray(entry.metrics) && entry.metrics.every(validMetric)));
    if (!Array.isArray(data))
        throw new Error('Unexpected Tokscale output');
    // Tokscale also reports providers not shown here. A bad entry there must not block these.
    const shown = data.filter(entry => PROVIDERS.some(provider => provider.toLowerCase() === String(entry?.provider).toLowerCase()));
    if (!shown.every(validEntry))
        throw new Error('Unexpected Tokscale output');
    return shown;
}

export function providerQuotas(data, provider) {
    // Antigravity's pool for Claude and GPT models is left out: only its Gemini limits are of interest.
    const matches = data.filter(entry => entry.provider?.toLowerCase() === provider.toLowerCase() &&
        entry.account?.id !== 'claude-and-gpt-models');
    if (!matches.length)
        return [];
    const active = matches.filter(entry => entry.account?.is_active);
    return active.length ? active : [matches[0]];
}

export function providerUsage(row, provider) {
    return row?.agents?.find(agent => agent.agent?.toLowerCase() === provider.toLowerCase()) ?? null;
}

export function quotaLabel(label) {
    if (label === '5h')
        return 'Session (5h)';
    if (label === 'weekly')
        return 'Weekly';
    return label;
}

export function usedText(used) {
    return Number.isFinite(used) ? `${used.toFixed(0)}% used` : 'unavailable';
}

// A limit past its reset time no longer counts.
function currentMetrics(data, providers, now) {
    return providers
        .flatMap(provider => providerQuotas(data, provider))
        .flatMap(entry => entry.metrics ?? [])
        .filter(metric => !metric.resets_at || !(new Date(metric.resets_at) <= now));
}

export function peakUsage(data, providers, now) {
    const used = currentMetrics(data, providers, now)
        .map(metric => metric.used_percent)
        .filter(value => Number.isFinite(value));
    return used.length ? Math.max(...used) : null;
}

// When the last of the used-up limits resets, or null if none is used up.
export function maxedUntil(data, providers, now) {
    const resets = currentMetrics(data, providers, now)
        .filter(metric => metric.used_percent >= 100 && metric.resets_at)
        .map(metric => new Date(metric.resets_at).getTime())
        .filter(Number.isFinite);
    return resets.length ? new Date(Math.max(...resets)) : null;
}

export function countdown(milliseconds) {
    const minutes = Math.max(1, Math.ceil(milliseconds / 60000));
    const hours = Math.floor(minutes / 60);
    if (hours >= 24)
        return `${Math.floor(hours / 24)}d ${hours % 24}h`;
    return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

// Models ccusage has no price for: their tokens count, but they add $0 to the cost.
export function unpricedModels(rows, provider) {
    const names = rows.flatMap(row => providerUsage(row, provider)?.modelBreakdowns ?? [])
        .filter(model => model.missingPricing)
        .map(model => model.modelName);
    return [...new Set(names)];
}

// Average daily cost so far this month, and the month's total at that pace.
export function burnRate(monthCost, now) {
    if (!Number.isFinite(monthCost))
        return null;
    const daily = monthCost / now.getDate();
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return {daily, projected: daily * days};
}

export function money(value) {
    return Number.isFinite(value) ? `$${value.toFixed(2)}` : 'unavailable';
}

export function tokens(value) {
    if (!Number.isFinite(value))
        return 'unavailable';
    // Each unit starts where the one below would round up to 1000.0.
    if (value >= 999.95e6)
        return `${(value / 1e9).toFixed(1)}B`;
    if (value >= 999.95e3)
        return `${(value / 1e6).toFixed(1)}M`;
    if (value >= 1e3)
        return `${(value / 1e3).toFixed(1)}K`;
    return String(value);
}
