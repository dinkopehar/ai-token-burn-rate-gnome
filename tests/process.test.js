import GLib from 'gi://GLib';

import {runCommand} from '../ai-token-burn-rate@pehar.dev/process.js';

function equal(actual, expected) {
    if (actual !== expected)
        throw new Error(`Expected ${expected}, got ${actual}`);
}

const run = (script, timeout) => new Promise(resolve =>
    runCommand(['sh', '-c', script], (error, stdout) => resolve({error, stdout}), timeout));

const success = await run('echo hello');
equal(success.error, null);
equal(success.stdout, 'hello\n');
equal((await run('exit 3')).error.message, 'sh failed');
// The background child keeps the pipe open after the shell is killed.
equal((await run('sleep 5 & wait', 1)).error !== null, true);

let missing = false;
try {
    runCommand(['no-such-command-here'], () => {});
} catch (_) {
    missing = true;
}
equal(missing, true);

let called = false;
runCommand(['sleep', '5'], () => {
    called = true;
})();
await new Promise(resolve => GLib.timeout_add(GLib.PRIORITY_DEFAULT, 300, () => {
    resolve();
    return GLib.SOURCE_REMOVE;
}));
equal(called, false);
print('process tests passed');
