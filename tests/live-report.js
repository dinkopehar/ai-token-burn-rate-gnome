import Gio from 'gi://Gio';
import {historySeries, historyStart, readReport} from '../ai-token-burn-rate@pehar.dev/report.js';

const now = new Date();
const process = Gio.Subprocess.new([
    'ccusage', 'daily', '--json', '--by-agent', '--sections', 'daily,monthly',
    '--since', historyStart(now, 14),
], Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE);
const [, stdout, stderr] = process.communicate_utf8(null, null);
if (!process.get_successful())
    throw new Error(stderr);
const report = readReport(JSON.parse(stdout), now);
if (report.today && (!Array.isArray(report.today.agents) || typeof report.today.totalTokens !== 'number'))
    throw new Error('Unexpected fields in today’s report');
for (const provider of ['Codex', 'Claude', 'Antigravity']) {
    if (historySeries(report.daily, provider, now, 14).length !== 14)
        throw new Error(`Unexpected ${provider} history length`);
}
print('live ccusage report parsed successfully');
