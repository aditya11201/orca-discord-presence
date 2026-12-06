# Comment audit: orca-discord-presence

Status: **Selesai.** 90 blok DELETE dihapus. 113 blok MOVE-TO-DOC dipindah ke `docs/code-notes.md` lalu dihapus dari kode. Shebang di `scripts/check-orca-compatibility.mjs` dipertahankan sebagai KEEP-FUNCTIONAL.

Koreksi: pada audit awal satu JSDoc di `src/lib/presence-model.mts` (baris 392-402) tercatat sebagai dua baris (392 dan 399). Itu satu blok, jadi total audit menjadi 204 blok dan MOVE-TO-DOC 113.
Dibuat dari `git ls-files`. Satu blok komentar (termasuk JSDoc multi-baris)
dihitung sebagai satu item. Kolom *status* sudah diperbarui setelah Fase 2.

## Tambahan: `docs/visual/orca-to-discord-flow.html`

Setelah laporan Fase 1, komentar di halaman ini ikut dihapus atas permintaan user:
124 komentar HTML (`<!-- -->`), 8 komentar CSS, dan 93 komentar JS. Teks aslinya
tidak dipindah ke dokumen, tetapi masih bisa diambil dari riwayat git:
`git show e9f4e2a:docs/visual/orca-to-discord-flow.html`.
Contoh kode di dalam string template tidak disentuh.

## Ringkasan

| Kategori | Jumlah | Arti |
|---|---:|---|
| DELETE | 90 | Boleh dihapus di Fase 2 |
| MOVE-TO-DOC | 114 | Pengetahuan non-obvious. Tidak dihapus sebelum user memutuskan |
| KEEP-FUNCTIONAL | 1 | Penanda toolchain. Tetap dipertahankan |
| **Total** | **205** | |

### Per file (dalam cakupan, file tanpa komentar tidak ditampilkan)

| File | Total | DELETE | MOVE-TO-DOC | KEEP-FUNCTIONAL |
|---|---:|---:|---:|---:|
| `src/main.mts` | 56 | 23 | 33 | 0 |
| `src/lib/presence-model.mts` | 39 | 10 | 29 | 0 |
| `src/lib/agent-identity.mts` | 29 | 13 | 16 | 0 |
| `src/lib/discord-ipc.mts` | 11 | 6 | 5 | 0 |
| `src/lib/orca-api.mts` | 9 | 4 | 5 | 0 |
| `src/lib/orca-sessions.mts` | 8 | 4 | 4 | 0 |
| `src/lib/socket-path.mts` | 9 | 1 | 8 | 0 |
| `test/manifest.test.mjs` | 1 | 0 | 1 | 0 |
| `test/agent-identity.test.mjs` | 13 | 11 | 2 | 0 |
| `test/orca-sessions.test.mjs` | 1 | 1 | 0 | 0 |
| `test/presence.test.mjs` | 6 | 4 | 2 | 0 |
| `test/presence-worker.test.mjs` | 17 | 13 | 4 | 0 |
| `scripts/check-orca-compatibility.mjs` | 1 | 0 | 0 | 1 |
| `scripts/smoke-live-discord.mjs` | 2 | 0 | 2 | 0 |
| `.github/workflows/ci.yml` | 1 | 0 | 1 | 0 |
| `.github/workflows/release.yml` | 2 | 0 | 2 | 0 |

### Di luar cakupan default (dicatat, tidak diaudit)

| Lokasi | Catatan |
|---|---|
| `dist/**` | Salinan hasil `tsc` dari `src/`. Sudah diverifikasi: build ulang ke folder sementara menghasilkan 7 file yang identik dengan `dist/` yang di-commit. Semua komentar di `dist/` ikut hilang saat build ulang setelah `src/` dibersihkan. Di dalamnya ada 7 baris `//# sourceMappingURL` yang harus dipertahankan (KEEP-FUNCTIONAL), tetapi tidak dimasukkan ke tabel. |
| `README.md` | Tidak ada komentar HTML. Baris `#` di sana adalah heading markdown, bukan komentar. |
| `docs/visual/orca-to-discord-flow.html` | 124 penanda `<!--`. Belum diaudit karena di luar cakupan. |

### Bukan komentar (false positive grep, tidak masuk tabel)

- `src/lib/agent-identity.mts` baris 311-317: URL di dalam string literal.
- `src/lib/presence-model.mts` baris 82: URL di dalam string literal.
- `src/lib/presence-model.mts` baris 301-303: regex `/^refs\/heads\//`.
- `scripts/check-orca-compatibility.mjs` baris 7: URL di dalam string literal.
- `test/presence.test.mjs` baris 524, 526, 542, 608: URL di dalam string literal.

### Catatan untuk keputusan user

- **Mayoritas komentar adalah MOVE-TO-DOC (114 dari 205).** Komentarnya berisi
  alasan desain, batasan platform Orca/Discord, dan kontrak privasi. Fase 2
  hanya akan menghapus DELETE (90 item). Jika tujuannya kode tanpa komentar
  sama sekali, 114 item ini perlu dipindah dulu ke dokumen.
- **Tiga catatan kerja tertunda (`ponytail:`)** ada di `src/main.mts:229`,
  `src/lib/agent-identity.mts:128`, dan `src/lib/presence-model.mts:306`.
  Ini ditandai MOVE-TO-DOC karena belum tentu sudah selesai.
- **Tiga komentar `Why:` di workflow CI/release** (`.github/workflows/`)
  menjelaskan kenapa `dist/` harus sinkron dengan `src/`. Pengetahuan ini
  penting untuk maintainer.
- Komentar di dalam tes dengan label kasus (misalnya `// Malformed JSON.`)
  ditandai DELETE karena nama tes sudah menjelaskan maksudnya. Jika nama tes
  dianggap kurang jelas, perbaiki namanya dulu.
- **Satu komentar regresi** (`test/presence-worker.test.mjs:553-555`) ditandai
  DELETE karena termasuk catatan riwayat. Sebelum dihapus, sebaiknya nama tes
  yang menjelaskan regresinya.

## Tabel per file

Kolom status: `deleted` untuk DELETE, `moved` untuk MOVE-TO-DOC,
`kept` untuk KEEP-FUNCTIONAL.

### `src/main.mts`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 1-11 | MOVE | `Lifetime note: worker reaped after 5 min idle` | Alasan arsitektural dari batas platform Orca; menjelaskan sifat presence yang ephemeral | moved |
| 68 | DELETE | `Pre-session builds keyed the timer on the busy window` | Catatan riwayat build lama; logika migrasi sudah ada di kode | deleted |
| 71-74 | MOVE | `Default Discord application ID. Public, not an OAuth secret` | Keputusan keamanan yang perlu didokumentasikan | moved |
| 77 | MOVE | `Coalesce bursts: one transition fans out several events` | Alasan debounce yang tidak terlihat dari kode | moved |
| 79 | MOVE | `Discord throttles SET_ACTIVITY at roughly 5 calls / 15s` | Batasan platform | moved |
| 82 | MOVE | `Bot lists change rarely, one CLI call per bot` | Alasan interval refresh yang lebih lambat | moved |
| 86-89 | MOVE | `Header and asset keys undefined when unset` | Kontrak: undefined berarti default, "" berarti dimatikan | moved |
| 96 | DELETE | `Swap the logo for the agent that ran most recently` | Mengulang nama field | deleted |
| 98 | MOVE | `Per-agent artwork overrides: asset key or https URL` | Format yang diterima (kontrak setting) | moved |
| 100 | DELETE | `Directory holding the host's agent-hooks/ rows` | Mengulang nama field | deleted |
| 109 | DELETE | `Whether the configured id matches this fork's default app` | Mengulang nama field | deleted |
| 111 | DELETE | `The header template as configured` | Mengulang nama field | deleted |
| 113 | DELETE | `The header as published` | Mengulang nama field | deleted |
| 115 | DELETE | `Unix ms Discord's elapsed timer counts from` | Mengulang nama field | deleted |
| 117 | DELETE | `Art asset key published as the large image` | Mengulang nama field | deleted |
| 119 | DELETE | `Agent whose logo is published` | Mengulang nama field | deleted |
| 121 | DELETE | `Art key or URL actually published as the logo` | Mengulang nama field | deleted |
| 123 | DELETE | `Art asset key published as the badge` | Mengulang nama field | deleted |
| 129-133 | MOVE | `Module-scoped because host calls the deactivate export` | Alasan arsitektural | moved |
| 143-144 | MOVE | `Takes a level when passed, cycles otherwise` | Kontrak perilaku command | moved |
| 148-150 | MOVE | `Orca has no text-input affordance for commands` | Batasan platform | moved |
| 162-164 | MOVE | `Event has no agent identity; join runs on every status change` | Alasan desain join | moved |
| 172-173 | MOVE | `Clear status on the way out; stale count is worse than none` | Alasan perilaku shutdown | moved |
| 211 | DELETE | `Chat panes from orca agent list, joined with bot ownership` | Mengulang nama field | deleted |
| 213 | DELETE | `Last parsed chat rows` | Mengulang nama field | deleted |
| 217 | DELETE | `Set after first chat-lookup failure so it logs once` | Nama flag sudah menjelaskan maksudnya | deleted |
| 222-223 | MOVE | `Consent per manifest; a narrowed grant costs a skipped call` | Alasan perilaku terhadap grant host | moved |
| 229 | MOVE | `ponytail: reuse the refresh poll; phase timer if boundaries matter` | Catatan kerja tertunda; perlu konfirmasi user apakah masih relevan | moved |
| 251-256 | MOVE | `Plugin API exposes no app-session identity or start time` | Batasan API; alasan stamp disimpan dan tidak di-clear | moved |
| 273-278 | MOVE | `Identities public; empty map whenever file is missing or unreadable` | Kontrak fungsi dan alasan visibilitasnya | moved |
| 280-282 | MOVE | `Why: no dynamicAgentImage guard on the identity read` | Alasan eksplisit (Why:) | moved |
| 285-286 | MOVE | `Chat panes fill only keys the terminal rows do not name` | Aturan prioritas data | moved |
| 293-297 | MOVE | `Refresh chat cache; a failure keeps the previous cache` | Kontrak perilaku saat CLI gagal | moved |
| 328 | DELETE | `Logo for the agent that ran most recently, or undefined` | Mengulang signature dan nama | deleted |
| 341-342 | MOVE | `Fallback key would be published anyway through this path` | Alasan perilaku fallback | moved |
| 405-408 | MOVE | `Migrates a busy-since stamp written by a build that restarted the timer` | Alasan migrasi yang tidak terlihat dari kode | moved |
| 449 | DELETE | `Non-fatal: without focus context, presence falls back to counts` | Terlihat dari try/catch dan fallback di kode | deleted |
| 475-476 | MOVE | `Bot and folder workspaces have no terminals to name the worktree` | Batasan data host | moved |
| 482-484 | MOVE | `Focus poll also refreshes identities and OMP tails while quiet` | Alasan perilaku polling | moved |
| 486-487 | MOVE | `workspace.changed exists but the manifest does not declare it` | Batasan manifest host | moved |
| 493 | MOVE | `Applies events only after persisted state has loaded or failed` | Invariant urutan startup | moved |
| 544-545 | MOVE | `Identical payloads still cost a rate-limit slot` | Alasan dedupe payload | moved |
| 630-633 | DELETE | `Sets the privacy level from the argument or advances the cycle` | Mengulang kode dan nama fungsi | deleted |
| 648-650 | DELETE | `Sets the header from the argument or advances the preset cycle` | Mengulang kode dan nama fungsi | deleted |
| 661-662 | MOVE | `Templates and results differ; showing both makes blanking obvious` | Alasan UX preview | moved |
| 674 | DELETE | `Disabling agent artwork uses the configured or default image` | Mengulang kode | deleted |
| 696-703 | MOVE | `Drops connection and publishes again; re-fork reconnects now` | Alasan perilaku reconnect setelah worker di-reap | moved |
| 722 | DELETE | `Refresh now rather than waiting for the next focus poll` | Mengulang baris kode berikutnya | deleted |
| 739-740 | MOVE | `Mirrors what would be published; the point is to show Discord's view` | Tujuan perintah diagnostik | moved |
| 807 | DELETE | `Graceful stop: drop the status first, then tear down` | Urutan sudah terlihat di kode | deleted |
| 815 | DELETE | `Nothing actionable during teardown` | Penjelasan catch kosong; terlihat dari kode | deleted |
| 839 | MOVE | `Terminals are irrelevant to the card, so no focus change` | Aturan perilaku focus | moved |
| 851 | DELETE | `A configured id wins; blank or non-string falls back` | Mengulang kode | deleted |
| 859-862 | MOVE | `Keeps "" distinct from absent: blank turns header or logo off` | Kontrak setting | moved |
| 867-871 | MOVE | `Privacy argument shapes; unknown values mean no argument` | Kontrak argumen command | moved |
| 888-892 | MOVE | `Header argument shapes; "" is a value that hides the header` | Kontrak argumen command | moved |

### `src/lib/presence-model.mts`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 1-13 | MOVE | `Pure state model: why it stays free of IPC and the host API` | Alasan desain dan testability modul | moved |
| 20 | DELETE | `Orca's agent states, from AGENT_STATUS_STATES in the host` | Penunjuk sumber; tipe sudah jelas | deleted |
| 26-30 | MOVE | `Default is minimal, not full: branch names carry ticket ids` | Alasan default privasi | moved |
| 49-54 | MOVE | `Header lives in details; Discord app name cannot be set over IPC` | Batasan platform | moved |
| 57-62 | MOVE | `Header is a template so the privacy level still applies` | Alasan desain privasi | moved |
| 65 | DELETE | `Segment separator inside a header template` | Mengulang konstanta | deleted |
| 68-71 | MOVE | `Cycle ends on ''; hiding the header is a real choice` | Alasan urutan preset | moved |
| 80-82 | MOVE | `A public image URL works without an uploaded art asset` | Alasan default artwork | moved |
| 85 | DELETE | `Shown at minimal when the header has been blanked out` | Mengulang konstanta | deleted |
| 88-91 | MOVE | `Three workspace names before collapsing to +N keeps the line readable` | Alasan nilai konstanta | moved |
| 94 | DELETE | `Discord rejects details/state shorter than 2 or longer than 128` | Nilai batas sudah terlihat di konstanta dan clamp | deleted |
| 98-101 | MOVE | `Pane statuses TTL: worker is reaped and rehydrates from storage` | Alasan TTL | moved |
| 106-110 | MOVE | `agent is not carried by the plugin event stream; joined from rows` | Batasan event stream | moved |
| 117 | DELETE | `Bot that owns the chat behind this pane` | Mengulang nama field | deleted |
| 134 | DELETE | `Ids of worktrees with a working agent, sorted` | Mengulang nama field | deleted |
| 138 | DELETE | `Pane whose agent ran most recently` | Mengulang nama field | deleted |
| 199-200 | MOVE | `Why: status update must not clear an identity already joined` | Alasan eksplisit (Why:) | moved |
| 206-210 | MOVE | `Identities for unknown panes ignored; would inflate fleet counts` | Aturan perilaku dan alasannya | moved |
| 241 | MOVE | `Storage holds JSON, so Maps round-trip through plain objects` | Alasan konversi tipe | moved |
| 283-289 | MOVE | `Most recent identified agent; ties resolve by pane key` | Alasan deterministik (hindari republish) | moved |
| 306 | MOVE | `ponytail: ambiguous branches stay unnamed` | Catatan kerja tertunda; perlu konfirmasi user | moved |
| 344-346 | MOVE | `Sorted, not insertion-ordered, so payloads stay stable` | Alasan urutan (rate limit) | moved |
| 351-355 | MOVE | `Worktree name: path basename first, branch as fallback` | Alasan pilihan nama | moved |
| 363-368 | MOVE | `Only worktrees seen via worktree.created can be named` | Batasan data | moved |
| 392-397 | MOVE | `blocked and waiting are separate segments though Orca shows both as permission` | Alasan desain status | moved |
| 399-401 | MOVE | `workspaces passed only at full privacy` | Aturan privasi | moved |
| 433-436 | MOVE | `Project label: readContext name, else worktree path basename` | Aturan sumber nama | moved |
| 459-467 | MOVE | `Expands header template; privacy rules; split on the · separator` | Kontrak template | moved |
| 488-491 | MOVE | `Next template in cycle; a hand-typed header restarts the cycle` | Perilaku yang tidak terlihat dari kode | moved |
| 507 | MOVE | `Drops repeats so "Orca" plus project "orca" reads once` | Alasan dedupe | moved |
| 524-525 | MOVE | `Badge off by default; shipped app hosts no artwork under other keys` | Alasan default | moved |
| 536 | DELETE | `Milliseconds in the current busy window` | Mengulang nama field | deleted |
| 538 | DELETE | `Leading segment of the details line` | Mengulang nama field | deleted |
| 541-544 | DELETE | `Logo for the agent that ran most recently when dynamic logo is on` | Mengulang nama field | deleted |
| 549-560 | MOVE | `Payload builder contract and card layout example` | Contoh layout kartu; cocok dipindah ke README | moved |
| 580-581 | MOVE | `Why: bot name is a workspace-level label` | Alasan eksplisit (Why:) | moved |
| 604-605 | MOVE | `At minimal the fleet shape is not sensitive but names are` | Aturan privasi | moved |
| 616-617 | MOVE | `largeImage '' means no image and outranks the dynamic logo` | Aturan prioritas | moved |
| 628-629 | MOVE | `A small image needs a large one to sit on` | Batasan Discord | moved |

### `src/lib/agent-identity.mts`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 1-6 | MOVE | `Source of identities; only IDs and intent labels extracted` | Kontrak privasi | moved |
| 13 | DELETE | `Directory under userData holding status rows` | Mengulang konstanta | deleted |
| 15 | DELETE | `File under that directory, one row per pane key` | Mengulang konstanta | deleted |
| 18-21 | MOVE | `File carries prompts so it grows; cap stops a stall` | Alasan batas ukuran | moved |
| 23 | MOVE | `Rows beyond the limit ignored; Orca panes are far fewer` | Alasan batas jumlah | moved |
| 26 | DELETE | `Agent id as Orca reports it, per pane key` | Mengulang nama tipe | deleted |
| 31 | DELETE | `Bot the chat belongs to; bot chats only` | Mengulang nama field | deleted |
| 35-41 | MOVE | `userData per platform from env allowlist, not electron paths` | Alasan desain (batasan env worker) | moved |
| 67 | DELETE | `Absolute path of the persisted agent status file` | Mengulang nama fungsi | deleted |
| 74 | DELETE | `Directory holding agent-hooks/; defaults to userData` | Mengulang nama field | deleted |
| 78 | DELETE | `OpenCode session store; defaults to XDG data dir` | Mengulang nama field | deleted |
| 95-99 | MOVE | `Agent id precedence: payload.agentType first` | Aturan prioritas | moved |
| 128 | MOVE | `ponytail: 128 KiB tail; scan backward if large entries hide progress` | Catatan kerja tertunda; perlu konfirmasi user | moved |
| 146 | MOVE | `Missing, rotating or unreadable transcript must not stop updates` | Alasan perilaku catch | moved |
| 155 | DELETE | `Strip control characters and clamp to 64 chars` | Mengulang kode | deleted |
| 164 | MOVE | `OpenCode stores session parts in SQLite under the XDG data dir` | Lokasi data eksternal yang tidak terlihat dari kode | moved |
| 174-177 | MOVE | `OpenCode has no intent transcript; title in session part metadata` | Sumber data non-obvious | moved |
| 206 | MOVE | `Missing or reshaped OpenCode store must not stop presence updates` | Alasan perilaku catch | moved |
| 223-229 | MOVE | `Every failure mode returns an empty map` | Kontrak fungsi | moved |
| 260 | DELETE | `Ignore invalid rows without losing other agents` | Terlihat dari kode continue | deleted |
| 268 | MOVE | `Older Orca releases store the same data as JSON` | Kompatibilitas versi host | moved |
| 297 | DELETE | `Unreadable, denied or reshaped: no identities is a valid answer` | Terlihat dari kode catch | deleted |
| 302-309 | MOVE | `Artwork URLs checked upfront; Discord proxies each once; omp and claude use repo artwork` | Kontrak sumber artwork | moved |
| 313 | MOVE | `Orca's second OpenCode runtime; same product, same artwork` | Alasan key duplikat | moved |
| 320 | DELETE | `Display names for the agents Orca ships artwork for` | Mengulang nama | deleted |
| 334-338 | MOVE | `Discord accepts https URL or asset key; anything else is filtered` | Kontrak validasi | moved |
| 356 | DELETE | `Asset key to fall back to when the agent has no artwork` | Mengulang nama field | deleted |
| 360-364 | MOVE | `Per-agent override wins; unmapped agent keeps the fallback image` | Alasan fallback (missing key = persegi kosong) | moved |
| 380 | DELETE | `Reads a { agent: key } settings object` | Mengulang nama fungsi | deleted |

### `src/lib/discord-ipc.mts`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 1-11 | MOVE | `Dependency-free client: why; wire format of the frames` | Alasan desain dan format protokol | moved |
| 28 | MOVE | `Defensive cap: a well-behaved Discord never sends frames near this size` | Alasan batas | moved |
| 33 | DELETE | `Subset of Discord's response envelope this client acts on` | Mengulang nama tipe | deleted |
| 44-47 | DELETE | `Rich Presence payload: only fields this plugin sets are declared` | Mengulang nama tipe | deleted |
| 61-67 | MOVE | `null must survive JSON: it clears the activity; omitting it keeps the card` | Invariant protokol | moved |
| 84-89 | MOVE | `Frame decoder: a socket read can split or coalesce frames` | Alasan desain parser | moved |
| 152-158 | MOVE | `Client owns no retry policy; a retry loop outliving its worker is worse` | Alasan desain | moved |
| 183 | DELETE | `Tries every candidate path until one completes a handshake` | Mengulang nama fungsi | deleted |
| 257 | DELETE | `Wires the long-lived listeners once the handshake succeeded` | Mengulang nama fungsi | deleted |
| 336 | DELETE | `activity: null clears the status without dropping the connection` | Mengulang kode | deleted |
| 355 | DELETE | `Socket already gone; destroying is all that is left` | Terlihat dari catch | deleted |

### `src/lib/orca-api.mts`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 1-16 | MOVE | `Hand-maintained types from the host; treat type errors as signal` | Sumber referensi dan kebijakan maintenance | moved |
| 18 | DELETE | `PLUGIN_CAPABILITY_KINDS` | Penunjuk sumber; header sudah mencantumkan | deleted |
| 27 | DELETE | `AGENT_STATUS_STATES` | Penunjuk sumber | deleted |
| 50 | MOVE | `PLUGIN_EVENT_NAMES: a closed set in v0` | Fakta versi API upstream | moved |
| 59-62 | MOVE | `Result nullable: no focused worktree returns null, not an empty object` | Kontrak | moved |
| 67 | MOVE | `Enriched locally from Orca's terminal list, not the host projection` | Asal data | moved |
| 71 | DELETE | `JSON is all that crosses the storage and settings boundary` | Mengulang nama tipe | deleted |
| 74-77 | MOVE | `params void marks optional parameters; forbids passing one` | Alasan desain tipe | moved |
| 124 | DELETE | `Object handed to the default-exported activate` | Mengulang nama tipe | deleted |

### `src/lib/orca-sessions.mts`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 1-9 | MOVE | `Bot and chat sessions from the orca CLI; pane key format; parsers never throw` | Kontrak dan format | moved |
| 24 | DELETE | `Result envelope every orca --json command wraps its payload in` | Mengulang nama tipe | deleted |
| 29 | DELETE | `Chat rows from orca agent list, keyed by pane key` | Mengulang nama fungsi | deleted |
| 50-54 | MOVE | `Chat-only workspace: chat rows are the only link; ambiguous names stay unresolved` | Alasan aturan tautan | moved |
| 65 | DELETE | `Bot names from orca bot list` | Mengulang nama fungsi | deleted |
| 77 | DELETE | `Bot's name and the ids of its chats` | Mengulang nama tipe | deleted |
| 91-93 | MOVE | `Chat attributed to the first bot whose list contains it` | Aturan prioritas | moved |
| 113-115 | MOVE | `orca executable overridable with ORCA_CLI_COMMAND; Linux ships orca-ide` | Alasan konfigurasi env | moved |

### `src/lib/socket-path.mts`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 1-13 | MOVE | `Linux under Orca: env allowlist drops XDG_RUNTIME_DIR; path rebuilt from uid` | Alasan desain dan batasan env worker | moved |
| 18 | MOVE | `Discord numbers sockets 0..9 and stops accepting beyond that` | Batasan platform | moved |
| 21-25 | MOVE | `Sandboxed builds keep the socket in a private subdirectory (Flatpak, Snap)` | Alasan daftar path | moved |
| 47-50 | DELETE | `Runtime directories to scan; uid is optional` | Mengulang signature | deleted |
| 59-60 | MOVE | `Present when Orca's allowlist grows or the plugin runs outside the worker` | Alasan prioritas | moved |
| 62-64 | MOVE | `Why: allowlist drops XDG_RUNTIME_DIR; reconstruction makes Linux work` | Alasan eksplisit (Why:) | moved |
| 68 | MOVE | `macOS: per-user temp dir, which the allowlist does carry` | Fakta platform | moved |
| 76-78 | MOVE | `Windows named pipes need no directory search; namespace is flat` | Alasan desain | moved |
| 109-112 | MOVE | `Windows unfiltered; the connect attempt is the existence check` | Alasan desain | moved |

### `test/manifest.test.mjs`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 41-43 | MOVE | `Manifest keybinding binds consent; users bind their own chords in Settings` | Alasan tes; konteks untuk maintainer | moved |

### `test/agent-identity.test.mjs`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 18 | DELETE | `Mirrors the host's last-status.json layout for one row` | Mengulang nama fixture | deleted |
| 30-35 | DELETE | `Row shaped like the host's; prompt fields present to prove they are not copied` | Maksud tes sudah tercermin di assertion | deleted |
| 70 | DELETE | `No HOME at all is a valid configuration` | Label kasus tes | deleted |
| 76 | DELETE | `A relative or absent override falls back to platform resolution` | Label kasus tes | deleted |
| 91 | DELETE | `Row's prompt and assistant message must not survive the read` | Label assertion | deleted |
| 133 | DELETE | `Missing file: the normal state before the first agent runs` | Label kasus tes | deleted |
| 135 | DELETE | `Malformed JSON` | Label kasus tes | deleted |
| 138 | DELETE | `Oversized file` | Label kasus tes | deleted |
| 143 | DELETE | `Rows without an agent id are skipped` | Label kasus tes | deleted |
| 166 | DELETE | `A built-in source is only used when no override names the agent` | Label kasus tes | deleted |
| 171-172 | MOVE | `Unmapped agent keeps fallback: a missing key publishes an empty square` | Alasan kasus tes | moved |
| 213-214 | MOVE | `File path or non-image URL would be sent and rejected by Discord` | Alasan kasus tes | moved |
| 223-224 | DELETE | `Rejected override lands on the configured fallback` | Label kasus tes | deleted |

### `test/orca-sessions.test.mjs`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 74 | DELETE | `Two workspaces sharing a display name stay unresolved` | Label kasus tes | deleted |

### `test/presence.test.mjs`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 207-208 | MOVE | `Orca maps waiting and blocked alike onto "agent needs attention"` | Fakta perilaku host | moved |
| 232-233 | MOVE | `Nothing configured: the shipped app hosts no badge artwork` | Alasan default | moved |
| 240 | DELETE | `A badge without a logo has nothing to sit on and is dropped` | Label kasus tes | deleted |
| 350 | DELETE | `A hand-written header is not in the cycle` | Label kasus tes | deleted |
| 450 | DELETE | `Banner: section divider` | Banner dekoratif | deleted |
| 460 | DELETE | `A later status update must not clear the identity` | Label assertion | deleted |

### `test/presence-worker.test.mjs`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 1-6 | MOVE | `Drives main.mjs through a fake orca host; what the tests guarantee with or without Discord` | Alasan desain harness | moved |
| 17-18 | MOVE | `Missing orca executable keeps these tests hermetic` | Alasan desain tes | moved |
| 105 | DELETE | `Lets the runtime's awaited chain settle without timers` | Mengulang nama helper | deleted |
| 118-119 | MOVE | `Command list read from the manifest so a mismatch fails here` | Alasan desain tes | moved |
| 244 | DELETE | `17-20 digits: Discord ids are 64-bit snowflakes` | Label kasus tes | deleted |
| 306 | DELETE | `Object forms a host or keybinding might send` | Label kasus tes | deleted |
| 312 | DELETE | `An empty string is a value: it hides the header` | Label kasus tes | deleted |
| 328 | DELETE | `full to minimal: the template stays, resolved names do not` | Label kasus tes | deleted |
| 368 | DELETE | `Simulate the re-fork: a fresh host with state already in storage` | Label kasus tes | deleted |
| 387-388 | DELETE | `working to done to working must not move the clock` | Label assertion | deleted |
| 401 | DELETE | `A reaped worker restoring its state continues the same timer` | Label kasus tes | deleted |
| 418 | DELETE | `Adopted, not restarted: upgrading keeps the current timer` | Label kasus tes | deleted |
| 448 | DELETE | `Object forms a host or automation might send` | Label kasus tes | deleted |
| 454 | DELETE | `Anything that is not a level means no argument, which cycles` | Label kasus tes | deleted |
| 471-474 | MOVE | `Discord may or may not run on the host; the command reports state instead of rejecting` | Catatan lingkungan tes; penting untuk maintainer | moved |
| 553-555 | DELETE | `Regression: identity read was gated on dynamicAgentImage` | Catatan riwayat regresi; nama tes sebaiknya menjelaskan ini | deleted |
| 577-578 | DELETE | `Report still names the latest agent; what must not happen is publishing it` | Label assertion | deleted |

### `scripts/check-orca-compatibility.mjs`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 1 | KEEP-FUNCTIONAL | `#!/usr/bin/env node` | Shebang; wajib untuk eksekusi langsung | kept |

### `scripts/smoke-live-discord.mjs`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 1-7 | MOVE | `Live smoke test: publishes to the real Discord; not part of the suite; run command` | Instruksi run dan peringatan; cocok dipindah ke README | moved |
| 43-45 | MOVE | `Real agent identities; an argument forces one agent id` | Cara pemakaian | moved |

### `.github/workflows/ci.yml`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 20-22 | MOVE | `Why: Orca installs the plugin as-is, so a stale dist/ ships` | Alasan CI | moved |

### `.github/workflows/release.yml`

| Baris | Kategori | Potongan | Alasan | Status |
|---|---|---|---|---|
| 23-24 | MOVE | `Why: Orca installs the tagged tree as-is; dist/ must match src/` | Alasan CI | moved |
| 35-37 | MOVE | `Why: marketplace pins a commit; the tag must match the manifest version` | Alasan CI | moved |

## Daftar MOVE-TO-DOC yang butuh keputusan user

- `.github/workflows/ci.yml`: 1 item (lihat tabel per file)
- `.github/workflows/release.yml`: 2 item (lihat tabel per file)
- `scripts/smoke-live-discord.mjs`: 2 item (lihat tabel per file)
- `src/lib/agent-identity.mts`: 16 item (lihat tabel per file)
- `src/lib/discord-ipc.mts`: 5 item (lihat tabel per file)
- `src/lib/orca-api.mts`: 5 item (lihat tabel per file)
- `src/lib/orca-sessions.mts`: 4 item (lihat tabel per file)
- `src/lib/presence-model.mts`: 29 item (lihat tabel per file)
- `src/lib/socket-path.mts`: 8 item (lihat tabel per file)
- `src/main.mts`: 33 item (lihat tabel per file)
- `test/agent-identity.test.mjs`: 2 item (lihat tabel per file)
- `test/manifest.test.mjs`: 1 item (lihat tabel per file)
- `test/presence-worker.test.mjs`: 4 item (lihat tabel per file)
- `test/presence.test.mjs`: 2 item (lihat tabel per file)
