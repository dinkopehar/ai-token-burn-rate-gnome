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
let missing = false;
try {
    runCommand(['no-such-command-here'], () => {});
} catch (_) {
    missing = true;
}
equal(missing, true);

const delay = ms => new Promise(resolve => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
    resolve();
    return GLib.SOURCE_REMOVE;
}));

// A surviving child would write the marker after its wrapper was killed.
const dir = GLib.dir_make_tmp('burn-rate-XXXXXX');
const marker = `${dir}/survived`;
const script = `(sleep 3; touch ${GLib.shell_quote(marker)}) & wait`;
try {
    let called = false;
    const stop = runCommand(['sh', '-c', script], () => {
        called = true;
    });
    await delay(200);
    stop();
    const timed = await run(script, 1);
    equal(timed.error !== null, true);
    await delay(3200);
    equal(called, false);
    equal(GLib.file_test(marker, GLib.FileTest.EXISTS), false);
} finally {
    GLib.unlink(marker);
    GLib.rmdir(dir);
}
print('process tests passed');
