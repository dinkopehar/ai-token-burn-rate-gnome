import Gio from 'gi://Gio';
import {providerQuotas, readQuotas, usedText} from '../ai-token-burn-rate@pehar.dev/report.js';

const process = Gio.Subprocess.new(['tokscale', 'usage', '--json'],
    Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE);
const [, stdout] = process.communicate_utf8(null, null);
if (!process.get_successful())
    throw new Error('Tokscale quota request failed');
const data = readQuotas(JSON.parse(stdout));
for (const provider of ['Codex', 'Claude', 'Antigravity']) {
    const quotas = providerQuotas(data, provider);
    if (!quotas.length || !quotas.some(quota => Array.isArray(quota.metrics) && quota.metrics.length))
        throw new Error(`${provider} quota unavailable`);
    for (const quota of quotas) {
        for (const metric of quota.metrics ?? []) {
            if (typeof metric.used_percent !== 'number' || !metric.label || !usedText(metric.used_percent))
                throw new Error(`Unexpected ${provider} metric`);
        }
    }
}
print('live Codex, Claude, and Antigravity quota reports parsed successfully');
