function asRecord(value) {
    return typeof value === 'object' && value !== null ? value : null;
}
function nonEmptyString(value) {
    return typeof value === 'string' ? value.trim() : '';
}
function resultOf(json) {
    return asRecord(asRecord(json)?.['result']);
}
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
export function orcaCliCommand(env = process.env, platform = process.platform) {
    return env['ORCA_CLI_COMMAND'] ?? (platform === 'linux' ? 'orca-ide' : 'orca');
}
//# sourceMappingURL=orca-sessions.mjs.map