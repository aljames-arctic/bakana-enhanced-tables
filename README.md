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
  - Preserves Foundry's standard `token`, `actor`, and `speaker` root macro variables while nesting all Enhanced Tables data under `bet` (`bet.caster`, `bet.targets`, `bet.table`, `bet.result`, `bet.roll`, `bet.user`, `bet.args`, `bet.stack`, `bet.depth`) to avoid colliding with common local variable names inside macros.
  - Serializes Foundry Documents/Placeables as UUIDs across `socketlib` and rehydrates them into live objects on the GM client.
- **Bundled Compendium Scripts & Tables** (grouped under the **Bakana's Enhanced Tables** Compendium folder, along with the auto-created **BET - Table Macros** world compendium):
  - **BET - World Scripts** (`bakana-enhanced-tables.world-scripts`):
    - `[Faerzress] Wild Magic Surge (World Script)` — Watches spell casts (Midi-QOL `midi-qol.RollComplete` or native `dnd5e.postUseActivity`), checks `isRunningTableMacro()`, rolls `1d20` against the active scene's `world.faerzressThreshold` flag, and rolls the `Wild Magic Surge` table with the casting token passed as `caster`.
  - **BET - Macro Bar** (`bakana-enhanced-tables.misc-scripts`):
    - `[Faerzress] Wild Magic Surge - Threshold Adjuster` — GM hotbar `DialogV2` tool to adjust the active scene's `world.faerzressThreshold` flag mid-fight (`Off (0)`, `RAW (1)`, or custom `0–20`).
    - `[Enhanced Tables] Roll Table With Selected Caster` — Utility dialog to roll any RollTable with the currently selected token explicitly passed as `caster`.
    - `Validation Scripts` / `[Enhanced Tables] Validate Table Effects Walkthrough` — Interactive GM walkthrough macro that runs a preflight check (verifying linked macros, callbacks, bundled actors, and live image assets), deterministically executes each entry through `bet.rollTable(...)`, reports ActiveEffect/token changes, and cleans up state between steps.
  - **BET - Tables** (`bakana-enhanced-tables.tables`):
    - `Wild Magic Surge` — Complete 25-entry 2024 d100 Wild Magic Surge rollable table pre-linked to the macros in **BET - Action Macros**.
  - **BET - Action Macros** (`bakana-enhanced-tables.action-macros`):
    - `Wild Magic Surge` folder — All 25 automated action macros (`[01-04]` through `[97-100]`) utilizing MidiQOL workflows, DAE timers, and Active Effects, plus 9 MidiQOL/DAE callback macros under `Wild Magic Surge / Effect Callbacks`.
  - **BET - Actors** (`bakana-enhanced-tables.actors`):
    - `Wild Magic Surge` folder — Pre-built D&D 5e NPC stat blocks required by Wild Magic Surge macros: `Modron Duodrone`, `Flumph`, `Modron Monodrone`, `Unicorn` (summoned by `[05-08]`), and `Goat` (Polymorph target for `[57-60]`).
    - Dragging the table and actors from **BET - Tables** and **BET - Actors** into your World sidebars lets you customize them (e.g., token art), and the Faerzress world script + action macros automatically prioritize your World copies while falling back to the bundled compendiums if not yet imported.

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

Or pass `context` directly to Foundry's native `RollTable#draw` / `RollTable#drawMany`:

```js
await table.draw({
  displayChat: true,
  context: {
    caster: casterToken,
    args: { reason: "Faerzress Surge" }
  }
});
```

Pass `runMacros: false` to suppress macro execution for a specific draw.

## Variables Available Inside Table Entry Macros

Standard Foundry macro variables remain at the root; all Enhanced Tables structures are nested under `bet` so macro authors can freely declare local variables like `roll`, `result`, `table`, or `user` without identifier collisions.

| Variable | Description |
| :--- | :--- |
| `token` | Triggering `Token` placeable (Foundry standard, also at `bet.token`) |
| `actor` | Triggering `Actor` document (Foundry standard, also at `bet.actor`) |
| `speaker` | Standard Foundry `ChatMessage.SpeakerData` (also at `bet.speaker`) |
| `bet.caster` | Triggering `Token` placeable (or `Actor` if no canvas token is available) |
| `bet.targets` | Array of targeted `Token` placeables from the triggering user |
| `bet.table` | The `RollTable` document that was rolled |
| `bet.result` | The drawn `TableResult` document |
| `bet.roll` | The evaluated Foundry `Roll` instance |
| `bet.user` | The `User` who triggered the table roll |
| `bet.args` | Custom arguments object supplied by the caller (Documents/Tokens auto-rehydrated) |
| `bet.stack` | Frozen snapshot of the active recursion stack frames |
| `bet.depth` | Current recursion stack depth |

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
