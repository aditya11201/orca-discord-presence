import { existsSync } from 'node:fs';
import { posix } from 'node:path';
export const IPC_INDEX_LIMIT = 10;
const SANDBOX_SUBDIRS = [
    '',
    'app/com.discordapp.Discord',
    'app/com.discordapp.DiscordCanary',
    'app/com.discordapp.DiscordPTB',
    'snap.discord',
    'snap.discord-canary'
];
function pushBase(bases, value) {
    if (typeof value === 'string' && value.length > 0 && !bases.includes(value)) {
        bases.push(value);
    }
}
export function posixRuntimeBases({ env = {}, uid }) {
    const bases = [];
    pushBase(bases, env['XDG_RUNTIME_DIR']);
    if (typeof uid === 'number' && Number.isInteger(uid) && uid >= 0) {
        pushBase(bases, `/run/user/${uid}`);
    }
    pushBase(bases, env['TMPDIR']);
    pushBase(bases, env['TMP']);
    pushBase(bases, env['TEMP']);
    pushBase(bases, '/tmp');
    return bases;
}
export function candidateSocketPaths({ platform, env = {}, uid }) {
    if (platform === 'win32') {
        const name = env['DISCORD_IPC_PIPE_NAME'] || 'discord-ipc';
        const pipes = [];
        for (let index = 0; index < IPC_INDEX_LIMIT; index += 1) {
            pipes.push(`\\\\?\\pipe\\${name}-${index}`);
        }
        return pipes;
    }
    const paths = [];
    const seen = new Set();
    for (const base of posixRuntimeBases({ env, uid })) {
        for (const subdir of SANDBOX_SUBDIRS) {
            for (let index = 0; index < IPC_INDEX_LIMIT; index += 1) {
                const path = posix.join(base, subdir, `discord-ipc-${index}`);
                if (!seen.has(path)) {
                    seen.add(path);
                    paths.push(path);
                }
            }
        }
    }
    return paths;
}
export function probeSocketPaths({ platform, env = {}, uid, exists = existsSync }) {
    const candidates = candidateSocketPaths({ platform, env, uid });
    if (platform === 'win32') {
        return candidates;
    }
    return candidates.filter((path) => {
        try {
            return exists(path);
        }
        catch {
            return false;
        }
    });
}
//# sourceMappingURL=socket-path.mjs.map