# Bakana's Enhanced Tables

Enhances Foundry VTT Rollable Tables (Foundry V13 & V14) so GMs can attach and safely execute macros whenever table entries are rolled — not just output text to chat.

Built originally for an *Out of the Abyss* campaign where **Faerzress** triggers **Wild Magic Surges** on spellcasts and each rolled surge entry executes automated Foundry effects on the casting token.

## Features

- **RollTable Sheet Integration (Foundry V13 & V14)**:
  - Adds a Macro button (`</>`) to every entry row in `RollTableSheet` (edit mode), a subtle macro indicator pill in view mode, and macro controls inside `TableResultConfig`.
  - Click an unlinked entry to create a new macro or link an existing macro.
  - Click a linked entry to open the macro editor directly (right-click to change or unlink).
  - Unlinking or deleting a table entry **never deletes** the macro from the compendium so shared macros stay safe.
- **World-Generated Macro Compendium**:
  - Automatically creates and manages a world-level Macro compendium (`world.bakana-enhanced-tables-macros`, configurable in module settings) so your macros survive module updates.
  - Optionally organizes newly created macros into per-RollTable folders inside that compendium.
- **GM-Routed Macro Execution (`socketlib`)**:
  - Every triggered entry macro is routed through the active GM via `socketlib` so player-initiated rolls can safely run GM-only macros.
- **Recursion Stack & Infinite-Loop Protection**:
  - Tracks an active execution stack (`tableUuid`, `resultId`, `macroUuid`, `depth`) propagated across nested draws and GM socket hops.
  - Enforces a configurable maximum recursion depth (default `5`) and direct cycle detection.
  - Exposes `isRunningTableMacro()`, `getExecutionStack()`, `isTableOnStack()`, and `isMacroOnStack()` so world scripts (such as a spellcast Wild Magic Surge trigger) can skip re-triggering when a spell is cast from inside a RollTable macro.
- **Context & Argument Passing**:
  - Automatically passes `caster`, `token`, `actor`, `speaker`, `targets`, `table`, `result`, `roll`, `triggeringUser`, `args`, `tableMacroContext`, `tableMacroStack`, and `fromRollTable` directly into the macro execution scope.
  - Serializes Foundry Documents/Placeables as UUIDs across `socketlib` and rehydrates them into live objects on the GM client.
- **Bundled Compendium Scripts**:
  - **Bakana Enhanced Tables - World Scripts** (`bakana-enhanced-tables.world-scripts`):
    - `[Faerzress] Wild Magic Surge (World Script)` — Watches spell casts (Midi-QOL `midi-qol.RollComplete` or native `dnd5e.postUseActivity`), checks `isRunningTableMacro()`, rolls `1d20` against the active scene's `world.faerzressThreshold` flag, and rolls the `Wild Magic Surge` table with the casting token passed as `caster`.
  - **Bakana Enhanced Tables - Misc Scripts** (`bakana-enhanced-tables.misc-scripts`):
    - `[Faerzress] Wild Magic Surge - Threshold Adjuster` — GM hotbar `DialogV2` tool to adjust the active scene's `world.faerzressThreshold` flag mid-fight (`Off (0)`, `RAW (1)`, `2 Spires (2)`, `3 Spires (4)`, or custom `0–20`).
    - `[Enhanced Tables] Roll Table With Selected Caster` — Utility dialog to roll any RollTable with the currently selected token explicitly passed as `caster`.

## Requirements

- **Foundry VTT**: v13 or v14
- **Required Module**: [socketlib](https://foundryvtt.com/packages/socketlib)

## Passing Arguments When Rolling Programmatically

Use the module API (`game.modules.get("bakana-enhanced-tables").api` or `window.bakanaEnhancedTables`):

```js
const bet = game.modules.get("bakana-enhanced-tables").api;

// Prevent infinite triggers inside world scripts:
if (bet.isRunningTableMacro()) return;

await bet.rollTable("Wild Magic Surge", {
  caster: casterToken, // Token, TokenDocument, or Actor
  token: casterToken,
  actor: casterActor,
  targets: Array.from(game.user.targets),
  args: {
    item: spellItem,
    spellLevel: 3,
    triggerRoll: 1
  },
  drawOptions: { displayChat: true }
});
```

Or pass `bakanaContext` directly to Foundry's native `RollTable#draw` / `RollTable#drawMany`:

```js
await table.draw({
  displayChat: true,
  bakanaContext: {
    caster: casterToken,
    args: { reason: "Faerzress Surge" }
  }
});
```

Pass `runMacros: false` to suppress macro execution for a specific draw.

## Variables Available Inside Table Entry Macros

| Variable | Description |
| :--- | :--- |
| `caster` | Triggering `Token` placeable (or `Actor` if no canvas token is available) |
| `token` | Triggering `Token` placeable (if available) |
| `actor` | Triggering `Actor` document (if available) |
| `speaker` | Standard Foundry `ChatMessage.SpeakerData` |
| `targets` | Array of targeted `Token` placeables from the triggering user |
| `table` | The `RollTable` document that was rolled |
| `result` | The drawn `TableResult` document |
| `roll` | The evaluated Foundry `Roll` instance |
| `triggeringUser` | The `User` who triggered the table roll |
| `args` | Custom arguments object supplied by the caller (Documents/Tokens auto-rehydrated) |
| `tableMacroContext` | Full structured context object |
| `tableMacroStack` | Frozen snapshot of the active recursion stack frames |
| `fromRollTable` | Always `true` |

## Development

```bash
npm ci
npm run packs:build
npm run typecheck
npm test
npm run build
```

## License

MIT — see [LICENSE](LICENSE).
