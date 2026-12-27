// SPDX-FileCopyrightText: 2026 Dinko Pehar
// SPDX-License-Identifier: GPL-2.0-or-later

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const TIMEOUT_SECONDS = 60;

// Usual npm, pnpm and Bun folders: a terminal's PATH often has them when GNOME Shell's doesn't.
function searchPath() {
    const home = GLib.get_home_dir();
    return [
        `${home}/.local/bin`,
        `${home}/.npm-global/bin`,
        // pnpm 11 moved global commands into bin.
        `${home}/.local/share/pnpm/bin`,
        `${home}/.local/share/pnpm`,
        `${home}/.bun/bin`,
        GLib.getenv('PATH') || '/usr/local/bin:/usr/bin:/bin',
    ].join(':');
}

function findProgram(name, path) {
    const program = path.split(':')
        .map(dir => GLib.build_filenamev([dir, name]))
        .find(file => GLib.file_test(file, GLib.FileTest.IS_EXECUTABLE));
    if (!program)
        throw new Error(`${name} not found`);
    return program;
}

// Throws if the command can't start. Returns a function that stops it without calling onDone(error, stdout).
export function runCommand(command, onDone, timeoutSeconds = TIMEOUT_SECONDS) {
    const path = searchPath();
    const launcher = new Gio.SubprocessLauncher({
        flags: Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE,
    });
    launcher.setenv('PATH', path, true);
    // The launcher looks for commands on GNOME Shell's own PATH, not the one set above.
    const [program, setsid, killer] = [command[0], 'setsid', 'kill'].map(name => findProgram(name, path));

    // Keep the group ID even if the wrapper exits while its children hold the pipes.
    const process = launcher.spawnv([setsid, program, ...command.slice(1)]);
    const group = process.get_identifier();
    const cancellable = new Gio.Cancellable();
    let stopped = false;
    // Cancelling also ends the wait when a child of a wrapper script keeps the pipe open.
    const kill = () => {
        cancellable.cancel();
        process.force_exit(); // Also handles cancellation before setsid runs.
        if (group)
            Gio.Subprocess.new([killer, '-KILL', '--', `-${group}`], Gio.SubprocessFlags.STDERR_SILENCE);
    };
    let timeout = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, timeoutSeconds, () => {
        timeout = null;
        kill();
        return GLib.SOURCE_REMOVE;
    });
    const clearTimer = () => {
        if (timeout)
            GLib.source_remove(timeout);
        timeout = null;
    };
    process.communicate_utf8_async(null, cancellable, (_, result) => {
        if (stopped)
            return;
        stopped = true;
        clearTimer();
        let stdout;
        try {
            [, stdout] = process.communicate_utf8_finish(result);
            if (!process.get_successful())
                throw new Error(`${command[0]} failed`);
        } catch (error) {
            onDone(error, null);
            return;
        }
        onDone(null, stdout);
    });
    return () => {
        if (stopped)
            return;
        stopped = true;
        clearTimer();
        kill();
    };
}
