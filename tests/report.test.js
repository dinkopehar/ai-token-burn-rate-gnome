import {unpricedModels, burnRate, countdown, historySeries, historyStart, localDate, maxedUntil, money, peakUsage, providerQuotas, providerUsage, quotaLabel, readQuotas, readReport, tokens, usedText} from '../ai-token-burn-rate@pehar.dev/report.js';

function equal(actual, expected) {
    if (actual !== expected)
        throw new Error(`Expected ${expected}, got ${actual}`);
}

const date = new Date(2026, 10, 8, 12);
const today = {period: '2026-11-08', totalCost: 2};
const month = {period: '2026-11', totalCost: 7};
const report = readReport({daily: [{period: '2026-11-07'}, today], monthly: [month]}, date);
equal(localDate(date), '2026-11-08');
equal(report.today, today);
equal(report.month, month);
equal(readReport({daily: [], monthly: []}, date).today, null);
equal(money(1.239), '$1.24');
equal(money(undefined), 'unavailable');
equal(tokens(1234), '1.2K');
equal(tokens(2000000), '2.0M');
equal(tokens(999949), '999.9K');
equal(tokens(999999), '1.0M');
equal(tokens(999999999), '1.0B');
equal(tokens('5'), 'unavailable');
const codex = {provider: 'Codex', account: {is_active: true}, metrics: []};
equal(readQuotas([codex])[0], codex);
const others = [null, {}, {provider: 'Devin', metrics: {}}, {provider: 'Devin', metrics: [{used_percent: 3}]}];
equal(readQuotas([...others, codex]).length, 1);
for (const metrics of [[null], {}, [{label: 42}], [{label: 'Weekly', used_percent: '50'}]]) {
    let rejected = false;
    try {
        readQuotas([codex, {provider: 'Claude', metrics}]);
    } catch (_) {
        rejected = true;
    }
    equal(rejected, true);
}

const antigravityPools = [
    {provider: 'Antigravity', account: {id: 'gemini-models', label: 'Gemini Models', is_active: true}, metrics: []},
    {provider: 'Antigravity', account: {id: 'claude-and-gpt-models', label: 'Claude and GPT models', is_active: true}, metrics: []},
];
equal(providerQuotas([{provider: 'Claude'}, ...antigravityPools], 'Antigravity').length, 1);
equal(providerQuotas([{provider: 'Claude'}], 'Claude').length, 1);
equal(providerQuotas([{provider: 'Codex'}, codex], 'Codex').length, 1);
equal(providerQuotas([{provider: 'Codex'}, codex], 'codex')[0], codex);
equal(providerQuotas([], 'Antigravity').length, 0);
const claude = {agent: 'claude', totalCost: 1};
const antigravity = {agent: 'antigravity', totalCost: 0.14, totalTokens: 286433};
equal(providerUsage({agents: [claude, antigravity]}, 'Claude'), claude);
equal(providerUsage({agents: [claude, antigravity]}, 'Antigravity'), antigravity);
equal(providerUsage(null, 'Codex'), null);
equal(quotaLabel('5h'), 'Session (5h)');
equal(quotaLabel('weekly'), 'Weekly');
equal(usedText(25), '25% used');
equal(usedText(undefined), 'unavailable');
equal(historyStart(new Date(2026, 10, 8, 12), 14), '2026-10-26');
equal(historyStart(new Date(2026, 10, 28, 12), 14), '2026-11-01');
const history = historySeries([
    {period: '2026-10-26', agents: [{agent: 'codex', totalTokens: 100, totalCost: 1.5}]},
    {period: '2026-11-08', agents: [{agent: 'codex', totalTokens: 20}, antigravity]},
], 'Codex', date, 14);
equal(history.length, 14);
equal(history[0].date, '2026-10-26');
equal(history[0].tokens, 100);
equal(history[0].cost, 1.5);
equal(history[1].tokens, 0);
equal(history[13].date, '2026-11-08');
equal(history[13].cost, null);
const antigravityHistory = historySeries([
    {period: '2026-11-08', agents: [antigravity]},
], 'Antigravity', date, 14);
equal(antigravityHistory[13].tokens, 286433);
equal(antigravityHistory[13].cost, 0.14);
const limits = [
    {provider: 'Codex', metrics: [{used_percent: 40}, {used_percent: 99, resets_at: '2026-11-01T00:00:00Z'}]},
    {provider: 'Claude', metrics: [{used_percent: 72, resets_at: '2026-11-20T00:00:00Z'}]},
    {provider: 'Copilot', metrics: [{used_percent: 90}]},
];
equal(peakUsage(limits, ['Codex', 'Claude'], date), 72);
equal(peakUsage([], ['Codex'], date), null);
equal(maxedUntil(limits, ['Codex', 'Claude'], date), null);
equal(maxedUntil([{provider: 'Codex', metrics: [
    {used_percent: 100, resets_at: '2026-11-09T00:00:00Z'},
    {used_percent: 100, resets_at: '2026-11-12T00:00:00Z'},
]}], ['Codex'], date).toISOString(), '2026-11-12T00:00:00.000Z');
equal(maxedUntil([{provider: 'Codex', metrics: [{used_percent: 100, resets_at: null}]}], ['Codex'], date), null);
equal(countdown(80 * 60000), '1h 20m');
equal(countdown(1000), '1m');
equal(countdown(51 * 3600000), '2d 3h');
equal(burnRate(80, date).daily, 10);
equal(burnRate(80, date).projected, 300);
equal(burnRate(undefined, date), null);
equal(historySeries([], 'Codex', date, 30).length, 30);
equal(historyStart(new Date(2026, 10, 28, 12), 30), '2026-10-30');
const unpriced = {agents: [{agent: 'claude', modelBreakdowns: [{modelName: 'new', missingPricing: true}, {modelName: 'old'}]}]};
equal(unpricedModels([unpriced, unpriced, null], 'Claude').join(), 'new');
let rejected = false;
try {
    readReport({}, date);
} catch (_) {
    rejected = true;
}
equal(rejected, true);
print('report tests passed');
