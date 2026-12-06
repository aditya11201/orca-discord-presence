import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { DiscordPresenceClient } from './lib/discord-ipc.mjs';
import { applyAgentIdentities, DEFAULT_HEADER, DEFAULT_LARGE_IMAGE, DEFAULT_PRIVACY, applyAgentStatus, applyWorktreeCreated, applyWorktreeRemoved, buildActivity, createPresenceState, deserializeState, isPrivacyLevel, latestAgent, nextHeader, nextPrivacy, renderHeader, pruneStale, serializeState, summarize } from './lib/presence-model.mjs';
import { describeAgent, readAgentIdentities, readAgentImages, resolveAgentImage } from './lib/agent-identity.mjs';
import { buildChatIdentities, orcaCliCommand, parseBotChatIds, parseBotNames, parseChatAgents, resolveChatWorktree } from './lib/orca-sessions.mjs';
const execFileAsync = promisify(execFile);
const STORAGE_KEY = 'presence-state';
const STORAGE_SESSION_KEY = 'session-since';
const LEGACY_STORAGE_BUSY_SINCE_KEY = 'busy-since';
export const DEFAULT_CLIENT_ID = '1560068042283687946';
const PUBLISH_DEBOUNCE_MS = 1_500;
const MIN_PUBLISH_INTERVAL_MS = 4_000;
const RECONNECT_DELAYS_MS = [15_000, 30_000, 60_000];
const BOT_CHATS_INTERVAL_MS = 60_000;
const ORCA_CLI_OPTIONS = { timeout: 5_000, maxBuffer: 8 * 1024 * 1024 };
let activeRuntime = null;
export default function activate(orca) {
    activeRuntime?.dispose();
    const runtime = new PresenceRuntime(orca);
    activeRuntime = runtime;
    runtime.start();
    orca.commands.register('presence.toggle', () => runtime.toggleEnabled());
    orca.commands.register('presence.privacy', (args) => runtime.setPrivacy(args));
    orca.commands.register('presence.status', () => runtime.reportStatus());
    orca.commands.register('presence.reconnect', () => runtime.reconnectNow());
    orca.commands.register('presence.header', (args) => runtime.setHeader(args));
    orca.commands.register('presence.logo', () => runtime.toggleDynamicLogo());
    orca.events.on('workspace.created', (payload) => {
        runtime.onEvent((state) => applyWorktreeCreated(state, payload && { ...payload, worktreeId: payload.workspaceId }));
    });
    orca.events.on('workspace.removed', (payload) => {
        runtime.onEvent((state) => applyWorktreeRemoved(state, payload && { ...payload, worktreeId: payload.workspaceId }));
    });
    orca.events.on('agent.status.changed', (payload) => {
        runtime.onEvent((state) => applyAgentStatus(state, payload && { ...payload, worktreeId: payload.workspaceId }));
        runtime.onEvent((state) => applyAgentIdentities(state, runtime.readIdentities()));
    });
}
export async function deactivate() {
    const runtime = activeRuntime;
    activeRuntime = null;
    await runtime?.shutdown();
}
class PresenceRuntime {
    #orca;
    #granted;
    #state = createPresenceState();
    #settings = {
        enabled: true,
        privacy: DEFAULT_PRIVACY,
        clientId: DEFAULT_CLIENT_ID,
        header: undefined,
        assets: {
            largeImage: undefined,
            largeText: undefined,
            smallImage: undefined,
            smallText: undefined
        },
        dynamicAgentImage: true,
        agentImages: {},
        agentStateDir: undefined
    };
    #client = null;
    #connecting = false;
    #reconnectAttempt = 0;
    #sessionSince = 0;
    #lastPublishAt = 0;
    #lastPayload = '';
    #focus = null;
    #stateReady = false;
    #pendingEvents = [];
    #publishTimer = null;
    #reconnectTimer = null;
    #refreshTimer = null;
    #disposed = false;
    #lastError = null;
    #chatIdentities = new Map();
    #chats = new Map();
    #botChats = [];
    #botChatsAt = 0;
    #chatLookupFailed = false;
    constructor(orca) {
        this.#orca = orca;
        this.#granted = new Set(orca.grantedCapabilities ?? []);
    }
    start() {
        void this.#bootstrap();
        this.#refreshTimer = setInterval(() => {
            void this.#refreshFocus();
            if (this.#settings.enabled && this.#settings.privacy !== 'off') {
                this.#schedulePublish();
            }
        }, 15_000);
        this.#refreshTimer.unref?.();
    }
    async #bootstrap() {
        await this.#loadSettings();
        await this.#loadState();
        this.#stateReady = true;
        for (const mutate of this.#pendingEvents.splice(0)) {
            this.onEvent(mutate);
        }
        this.#startSession();
        await this.#refreshFocus();
        this.#schedulePublish();
    }
    #startSession() {
        if (this.#sessionSince > 0) {
            return;
        }
        this.#sessionSince = Date.now();
        if (this.#can('storage:own')) {
            void this.#orca.host
                .call('storage.set', { key: STORAGE_SESSION_KEY, value: this.#sessionSince })
                .catch(() => { });
        }
    }
    #can(capability) {
        return this.#granted.has(capability);
    }
    readIdentities() {
        const identities = readAgentIdentities({ agentStateDir: this.#settings.agentStateDir });
        for (const [paneKey, identity] of this.#chatIdentities) {
            if (!identities.has(paneKey))
                identities.set(paneKey, identity);
        }
        return identities;
    }
    async #refreshChats() {
        if (this.#disposed || !this.#can('agent:read'))
            return;
        const command = orcaCliCommand();
        try {
            const { stdout } = await execFileAsync(command, ['agent', 'list', '--json'], ORCA_CLI_OPTIONS);
            const chats = parseChatAgents(JSON.parse(stdout));
            if (Date.now() - this.#botChatsAt >= BOT_CHATS_INTERVAL_MS) {
                this.#botChatsAt = Date.now();
                const { stdout: botStdout } = await execFileAsync(command, ['bot', 'list', '--json'], ORCA_CLI_OPTIONS);
                const lists = [];
                for (const name of parseBotNames(JSON.parse(botStdout))) {
                    const { stdout: chatStdout } = await execFileAsync(command, ['bot', 'chats', '--bot', name, '--json'], ORCA_CLI_OPTIONS);
                    const parsed = parseBotChatIds(JSON.parse(chatStdout));
                    if (parsed)
                        lists.push(parsed);
                }
                this.#botChats = lists;
            }
            this.#chats = chats;
            this.#chatIdentities = buildChatIdentities(chats, this.#botChats);
            this.#chatLookupFailed = false;
        }
        catch (error) {
            if (!this.#chatLookupFailed) {
                this.#chatLookupFailed = true;
                this.#orca.log(`chat identity lookup unavailable: ${describeError(error)}`);
            }
        }
    }
    #agentImage() {
        if (!this.#settings.dynamicAgentImage) {
            return undefined;
        }
        const latest = latestAgent(this.#state, this.#settings.privacy === 'full' ? this.#focus : undefined);
        if (!latest) {
            return undefined;
        }
        const image = resolveAgentImage(latest.agent, {
            agentImages: this.#settings.agentImages,
            fallbackImage: this.#settings.assets.largeImage ?? DEFAULT_LARGE_IMAGE
        });
        return image.key === (this.#settings.assets.largeImage ?? DEFAULT_LARGE_IMAGE)
            ? undefined
            : image;
    }
    async #loadSettings() {
        if (!this.#can('settings:own')) {
            return;
        }
        try {
            const result = await this.#orca.host.call('settings.get');
            const stored = result.settings ?? {};
            this.#settings = {
                enabled: stored['enabled'] !== false,
                privacy: isPrivacyLevel(stored['privacy']) ? stored['privacy'] : DEFAULT_PRIVACY,
                clientId: readClientId(stored['clientId']),
                header: readOptionalString(stored['header']),
                assets: {
                    largeImage: readOptionalString(stored['largeImage']),
                    largeText: readOptionalString(stored['largeText']),
                    smallImage: readOptionalString(stored['smallImage']),
                    workingSmallImage: readOptionalString(stored['workingSmallImage']),
                    smallText: readOptionalString(stored['smallText'])
                },
                dynamicAgentImage: stored['dynamicAgentImage'] !== false,
                agentImages: readAgentImages(stored['agentImages']),
                agentStateDir: readOptionalString(stored['agentStateDir'])
            };
        }
        catch (error) {
            this.#orca.log(`settings unavailable, using defaults: ${describeError(error)}`);
        }
    }
    async #saveSetting(key, value) {
        if (!this.#can('settings:own')) {
            return;
        }
        try {
            await this.#orca.host.call('settings.set', { key, value });
        }
        catch (error) {
            this.#orca.log(`could not persist ${key}: ${describeError(error)}`);
        }
    }
    async #loadState() {
        if (!this.#can('storage:own')) {
            return;
        }
        try {
            const stored = await this.#orca.host.call('storage.get', { key: STORAGE_KEY });
            this.#state = pruneStale(deserializeState(stored.value), Date.now());
            const since = await this.#orca.host.call('storage.get', { key: STORAGE_SESSION_KEY });
            if (typeof since.value === 'number') {
                this.#sessionSince = since.value;
                return;
            }
            await this.#adoptLegacySessionSince();
        }
        catch (error) {
            this.#orca.log(`could not restore state: ${describeError(error)}`);
        }
    }
    async #adoptLegacySessionSince() {
        try {
            const legacy = await this.#orca.host.call('storage.get', {
                key: LEGACY_STORAGE_BUSY_SINCE_KEY
            });
            if (typeof legacy.value !== 'number') {
                return;
            }
            this.#sessionSince = legacy.value;
            await this.#orca.host.call('storage.set', { key: STORAGE_SESSION_KEY, value: legacy.value });
            await this.#orca.host.call('storage.delete', { key: LEGACY_STORAGE_BUSY_SINCE_KEY });
        }
        catch (error) {
            this.#orca.log(`could not adopt the previous timer: ${describeError(error)}`);
        }
    }
    async #persistState() {
        if (!this.#can('storage:own')) {
            return;
        }
        try {
            await this.#orca.host.call('storage.set', {
                key: STORAGE_KEY,
                value: serializeState(this.#state)
            });
        }
        catch (error) {
            this.#orca.log(`could not persist state: ${describeError(error)}`);
        }
    }
    async #refreshFocus() {
        if (this.#disposed || !this.#can('workspace:read')) {
            return;
        }
        const previous = this.#focus;
        let next;
        try {
            next = await this.#orca.host.call('workspace.readContext');
        }
        catch (error) {
            this.#orca.log(`workspace context unavailable: ${describeError(error)}`);
            next = null;
        }
        if (next?.terminals.some(({ id }) => id.startsWith('term_'))) {
            try {
                const command = orcaCliCommand();
                const { stdout } = await execFileAsync(command, ['terminal', 'list', '--json'], {
                    timeout: 5_000, maxBuffer: 8 * 1024 * 1024
                });
                const rows = JSON.parse(stdout)?.result?.terminals;
                if (Array.isArray(rows)) {
                    const ids = new Set(next.terminals.map(({ id }) => id));
                    const worktrees = new Set();
                    for (const row of rows) {
                        if (row && ids.has(row.handle) && typeof row.worktreeId === 'string' && row.worktreeId) {
                            worktrees.add(row.worktreeId);
                        }
                    }
                    if (worktrees.size === 1)
                        next = { ...next, worktreeId: [...worktrees][0] };
                }
            }
            catch {
                this.#orca.log('Terminal identity lookup unavailable; using legacy workspace matching.');
            }
        }
        await this.#refreshChats();
        if (next && !next.worktreeId) {
            const worktreeId = resolveChatWorktree(this.#chats, next.displayName);
            if (worktreeId)
                next = { ...next, worktreeId };
        }
        this.#focus = next;
        this.onEvent((state) => applyAgentIdentities(state, this.readIdentities()));
        if (this.#settings.privacy === 'full' && !sameFocus(previous, next)) {
            this.#schedulePublish();
        }
    }
    onEvent(mutate) {
        if (this.#disposed) {
            return;
        }
        if (!this.#stateReady) {
            this.#pendingEvents.push(mutate);
            return;
        }
        try {
            mutate(this.#state);
        }
        catch (error) {
            this.#orca.log(`event ignored: ${describeError(error)}`);
            return;
        }
        pruneStale(this.#state, Date.now());
        void this.#persistState();
        this.#schedulePublish();
    }
    #schedulePublish() {
        if (this.#disposed || this.#publishTimer) {
            return;
        }
        const sinceLast = Date.now() - this.#lastPublishAt;
        const delay = Math.max(PUBLISH_DEBOUNCE_MS, MIN_PUBLISH_INTERVAL_MS - sinceLast);
        this.#publishTimer = setTimeout(() => {
            this.#publishTimer = null;
            void this.#publish();
        }, delay);
        this.#publishTimer.unref?.();
    }
    async #publish() {
        if (this.#disposed || !this.#settings.enabled || this.#settings.privacy === 'off') {
            return;
        }
        if (!this.#settings.clientId) {
            this.#lastError = 'no Discord application id configured';
            return;
        }
        const activity = buildActivity({
            state: this.#state,
            focus: this.#focus,
            privacy: this.#settings.privacy,
            startedAt: this.#sessionSince,
            elapsedMs: Date.now() - this.#sessionSince,
            header: this.#settings.header,
            assets: this.#settings.assets,
            agentImage: this.#agentImage()
        });
        const encoded = JSON.stringify(activity);
        if (encoded === this.#lastPayload) {
            return;
        }
        const client = await this.#ensureClient();
        if (!client) {
            return;
        }
        try {
            await client.setActivity(activity);
            this.#lastPayload = encoded;
            this.#lastPublishAt = Date.now();
            this.#lastError = null;
        }
        catch (error) {
            this.#lastError = describeError(error);
            this.#orca.log(`could not publish presence: ${this.#lastError}`);
        }
    }
    async #ensureClient() {
        if (this.#client?.connected) {
            return this.#client;
        }
        if (this.#connecting || this.#disposed) {
            return null;
        }
        this.#connecting = true;
        const client = new DiscordPresenceClient({
            clientId: this.#settings.clientId,
            log: (line) => this.#orca.log(line)
        });
        client.onDisconnect = (error) => {
            this.#client = null;
            this.#lastPayload = '';
            this.#lastError = describeError(error);
            this.#scheduleReconnect();
        };
        try {
            await client.connect();
            if (this.#disposed) {
                client.close();
                return null;
            }
            this.#client = client;
            this.#reconnectAttempt = 0;
            this.#lastError = null;
            return client;
        }
        catch (error) {
            this.#lastError = describeError(error);
            this.#orca.log(`discord unavailable: ${this.#lastError}`);
            this.#scheduleReconnect();
            return null;
        }
        finally {
            this.#connecting = false;
        }
    }
    #scheduleReconnect() {
        if (this.#disposed || this.#reconnectTimer || !this.#settings.enabled) {
            return;
        }
        const index = Math.min(this.#reconnectAttempt, RECONNECT_DELAYS_MS.length - 1);
        const delay = RECONNECT_DELAYS_MS[index] ?? RECONNECT_DELAYS_MS[0];
        this.#reconnectAttempt += 1;
        this.#reconnectTimer = setTimeout(() => {
            this.#reconnectTimer = null;
            this.#schedulePublish();
        }, delay);
        this.#reconnectTimer.unref?.();
    }
    async toggleEnabled() {
        this.#settings.enabled = !this.#settings.enabled;
        await this.#saveSetting('enabled', this.#settings.enabled);
        if (this.#settings.enabled) {
            this.#lastPayload = '';
            this.#schedulePublish();
        }
        else {
            await this.#clearPresence();
        }
        await this.#notify('Discord Presence', this.#settings.enabled ? 'Presence enabled.' : 'Presence disabled.');
        return { enabled: this.#settings.enabled };
    }
    async setPrivacy(args) {
        const requested = readPrivacyArg(args);
        this.#settings.privacy = requested ?? nextPrivacy(this.#settings.privacy);
        await this.#saveSetting('privacy', this.#settings.privacy);
        this.#lastPayload = '';
        if (this.#settings.privacy === 'off') {
            await this.#clearPresence();
        }
        else {
            this.#schedulePublish();
        }
        await this.#notify('Discord Presence', `Privacy level: ${this.#settings.privacy}`);
        return { privacy: this.#settings.privacy };
    }
    async setHeader(args) {
        const requested = readHeaderArg(args);
        const next = requested ?? nextHeader(this.#settings.header ?? DEFAULT_HEADER);
        this.#settings.header = next;
        await this.#saveSetting('header', next);
        this.#lastPayload = '';
        this.#schedulePublish();
        const headerText = this.#renderHeader(next);
        await this.#notify('Discord Presence', next === ''
            ? 'Header hidden.'
            : next === headerText
                ? `Header: ${headerText}`
                : `Header: ${next} → ${headerText}`);
        return { header: next, headerText };
    }
    async toggleDynamicLogo() {
        this.#settings.dynamicAgentImage = !this.#settings.dynamicAgentImage;
        await this.#saveSetting('dynamicAgentImage', this.#settings.dynamicAgentImage);
        this.#lastPayload = '';
        this.#schedulePublish();
        const latest = this.#settings.dynamicAgentImage
            ? latestAgent(this.#state, this.#settings.privacy === 'full' ? this.#focus : undefined) : null;
        await this.#notify('Discord Presence', this.#settings.dynamicAgentImage
            ? latest
                ? `Logo follows the latest agent: ${describeAgent(latest.agent)}.`
                : 'Logo follows the latest agent; no agent seen yet.'
            : 'Logo pinned to the configured image.');
        return {
            dynamicAgentImage: this.#settings.dynamicAgentImage,
            agent: latest?.agent ?? null
        };
    }
    async reconnectNow() {
        if (this.#reconnectTimer) {
            clearTimeout(this.#reconnectTimer);
            this.#reconnectTimer = null;
        }
        this.#reconnectAttempt = 0;
        this.#lastPayload = '';
        this.#client?.close();
        this.#client = null;
        if (this.#settings.enabled && this.#settings.privacy !== 'off') {
            await this.#refreshFocus();
            await this.#publish();
        }
        return this.reportStatus();
    }
    async reportStatus() {
        await this.#refreshFocus();
        const summary = summarize(this.#state);
        const header = this.#settings.header ?? DEFAULT_HEADER;
        const headerText = this.#renderHeader(header);
        const largeImage = this.#settings.assets.largeImage ?? DEFAULT_LARGE_IMAGE;
        const activity = buildActivity({
            state: this.#state, focus: this.#focus, privacy: this.#settings.privacy,
            assets: this.#settings.assets, elapsedMs: Date.now() - this.#sessionSince
        });
        const smallImage = activity?.assets?.small_image ?? '';
        const agentImage = this.#agentImage();
        const latest = latestAgent(this.#state, this.#settings.privacy === 'full' ? this.#focus : undefined);
        const publishedImage = agentImage?.key || largeImage;
        const connection = this.#client?.connected
            ? `connected (${this.#client.socketPath})`
            : (this.#lastError ?? 'not connected');
        const body = [
            `${this.#settings.enabled ? 'Enabled' : 'Disabled'} · privacy: ${this.#settings.privacy}`,
            [
                headerText,
                activity?.state
            ]
                .filter(Boolean)
                .join(' · '),
            this.#settings.dynamicAgentImage
                ? latest
                    ? `logo: ${publishedImage} (${describeAgent(latest.agent)})`
                    : `logo: ${publishedImage || 'off'} (no agent seen yet)`
                : `logo: ${publishedImage || 'off'}${smallImage ? ` · badge: ${smallImage}` : ''}`,
            connection
        ].join('\n');
        await this.#notify('Discord Presence', body);
        return {
            enabled: this.#settings.enabled,
            privacy: this.#settings.privacy,
            connected: Boolean(this.#client?.connected),
            socketPath: this.#client?.socketPath ?? null,
            usingDefaultApplication: this.#settings.clientId === DEFAULT_CLIENT_ID,
            header,
            headerText,
            sessionStartedAt: this.#sessionSince,
            largeImage,
            agent: latest?.agent ?? null,
            publishedImage,
            smallImage,
            summary,
            lastError: this.#lastError
        };
    }
    #renderHeader(template) {
        return renderHeader(template, {
            focus: this.#focus,
            state: this.#state,
            privacy: this.#settings.privacy
        });
    }
    async #clearPresence() {
        this.#lastPayload = '';
        if (!this.#client?.connected) {
            return;
        }
        try {
            await this.#client.setActivity(null);
        }
        catch (error) {
            this.#orca.log(`could not clear presence: ${describeError(error)}`);
        }
    }
    async #notify(title, body) {
        if (!this.#can('notifications:show')) {
            return;
        }
        try {
            await this.#orca.host.call('notifications.show', { title, body });
        }
        catch (error) {
            this.#orca.log(`${title}: ${body} (${describeError(error)})`);
        }
    }
    async shutdown() {
        if (this.#disposed) {
            return;
        }
        try {
            await this.#clearPresence();
        }
        catch {
        }
        this.dispose();
    }
    dispose() {
        this.#disposed = true;
        if (this.#publishTimer) {
            clearTimeout(this.#publishTimer);
        }
        if (this.#reconnectTimer) {
            clearTimeout(this.#reconnectTimer);
        }
        if (this.#refreshTimer) {
            clearInterval(this.#refreshTimer);
        }
        this.#publishTimer = null;
        this.#reconnectTimer = null;
        this.#refreshTimer = null;
        this.#client?.close();
        this.#client = null;
    }
}
function sameFocus(left, right) {
    return ((left?.displayName.trim() ?? '') === (right?.displayName.trim() ?? '') &&
        (left?.branch.trim() ?? '') === (right?.branch.trim() ?? ''));
}
function describeError(error) {
    return error instanceof Error ? error.message : String(error);
}
function readClientId(configured) {
    if (typeof configured === 'string' && configured.trim().length > 0) {
        return configured.trim();
    }
    return DEFAULT_CLIENT_ID;
}
function readOptionalString(configured) {
    return typeof configured === 'string' ? configured.trim() : undefined;
}
function readPrivacyArg(args) {
    if (isPrivacyLevel(args)) {
        return args;
    }
    if (typeof args === 'object' && args !== null) {
        const record = args;
        for (const key of ['privacy', 'level', 'value']) {
            const candidate = record[key];
            if (isPrivacyLevel(candidate)) {
                return candidate;
            }
        }
    }
    return undefined;
}
function readHeaderArg(args) {
    if (typeof args === 'string') {
        return args.trim();
    }
    if (typeof args === 'object' && args !== null) {
        const record = args;
        for (const key of ['header', 'value', 'text']) {
            const candidate = record[key];
            if (typeof candidate === 'string') {
                return candidate.trim();
            }
        }
    }
    return undefined;
}
//# sourceMappingURL=main.mjs.map