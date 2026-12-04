/**
 * Chat and bot sessions from the `orca` CLI. Orca runs bots and agent chats as
 * structured sessions whose pane keys are `structured-agent-session-<id>:<suffix>`,
 * and they never appear in the persisted terminal-agent rows, so their harness
 * and bot name come from `orca agent list` and `orca bot list` / `orca bot chats`.
 *
 * Every parser takes the already-decoded JSON and returns an empty result for
 * anything it does not recognise. None of them throw.
 */
function asRecord(value) {
    return typeof value === 'object' && value !== null ? value : null;
}
function nonEmptyString(value) {
    return typeof value === 'string' ? value.trim() : '';
}
/** The `result` envelope every `orca ... --json` command wraps its payload in. */
function resultOf(json) {
    return asRecord(asRecord(json)?.['result']);
}
/** Chat rows from `orca agent list --json`, keyed by pane key. Terminal rows are ignored. */
export function parseChatAgents(agentListJson) {
    const chats = new Map();
    const rows = resultOf(agentListJson)?.['agents'];
    if (!Array.isArray(rows))
        return chats;
    for (const row of rows) {
        const record = asRecord(row);
        if (record?.['kind'] !== 'chat')
            continue;
        const paneKey = nonEmptyString(record['paneKey']);
        const agent = nonEmptyString(record['agent']);
        if (!paneKey || !agent)
            continue;
        chats.set(paneKey, {
            agent,
            orcaSessionId: nonEmptyString(record['orcaSessionId']),
            worktreeId: nonEmptyString(record['worktreeId']),
            workspace: nonEmptyString(record['workspace'])
        });
    }
    return chats;
}
/**
 * Worktree id of a focused workspace that has only chats (bots, folder chats):
 * Orca's focus context carries no id and no terminals for those, so the chat
 * rows that name the workspace are the only link. Ambiguous names stay unresolved.
 */
export function resolveChatWorktree(chats, displayName) {
    const name = displayName.trim();
    if (!name)
        return undefined;
    const ids = new Set();
    for (const chat of chats.values()) {
        if (chat.workspace === name && chat.worktreeId)
            ids.add(chat.worktreeId);
    }
    return ids.size === 1 ? [...ids][0] : undefined;
}
/** Bot names from `orca bot list --json`. */
export function parseBotNames(botListJson) {
    const rows = resultOf(botListJson)?.['bots'];
    if (!Array.isArray(rows))
        return [];
    const names = [];
    for (const row of rows) {
        const name = nonEmptyString(asRecord(row)?.['name']);
        if (name)
            names.push(name);
    }
    return names;
}
/** The bot's name and the ids of its chats, from `orca bot chats --bot <name> --json`. */
export function parseBotChatIds(botChatsJson) {
    const result = resultOf(botChatsJson);
    const bot = nonEmptyString(result?.['bot']);
    if (!bot)
        return null;
    const rows = Array.isArray(result?.['chats']) ? result['chats'] : [];
    const ids = [];
    for (const row of rows) {
        const id = nonEmptyString(asRecord(row)?.['id']);
        if (id)
            ids.push(id);
    }
    return { bot, ids };
}
/**
 * Identities for chat panes. A chat whose `orcaSessionId` is in a bot's chat
 * list is attributed to that bot; the first bot listing it wins.
 */
export function buildChatIdentities(chats, botChats) {
    const botBySession = new Map();
    for (const { bot, ids } of botChats) {
        for (const id of ids) {
            if (!botBySession.has(id))
                botBySession.set(id, bot);
        }
    }
    const identities = new Map();
    for (const [paneKey, chat] of chats) {
        const bot = botBySession.get(chat.orcaSessionId);
        identities.set(paneKey, { agent: chat.agent, receivedAt: 0, ...(bot ? { bot } : {}) });
    }
    return identities;
}
/**
 * The `orca` executable, shared by every CLI call the plugin makes. Overridable
 * with `ORCA_CLI_COMMAND`; Linux ships the CLI as `orca-ide`.
 */
export function orcaCliCommand(env = process.env, platform = process.platform) {
    return env['ORCA_CLI_COMMAND'] ?? (platform === 'linux' ? 'orca-ide' : 'orca');
}
//# sourceMappingURL=orca-sessions.mjs.map