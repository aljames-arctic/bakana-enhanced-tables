/**
 * [Enhanced Tables] Validate Table Effects Walkthrough (Foundry v13 / v14 DialogV2)
 *
 * Interactive GM prompt walkthrough to validate every entry and linked macro on an Enhanced RollTable
 * (defaults to "Wild Magic Surge", supporting both World Tables and the bundled BET - Tables pack).
 *
 * Features:
 *   - Preflight check verifying linked macros, nested callback UUIDs, BET - Actors entries, and image assets.
 *   - Deterministic step-by-step execution through `bet.rollTable(...)` using each row's exact range roll.
 *   - Live inspection of added ActiveEffects, spawned tokens, and token visibility/lighting changes.
 *   - Non-modal DialogV2 verification prompts so you can cast spells, advance turns, or inspect sheets mid-step.
 *   - Automatic state snapshot & cleanup between steps (deletes newly added effects to exercise DAE "off" hooks,
 *     removes temporary summoned tokens, and restores HP/slots/position/visibility/light).
 *   - Final Pass / Flagged / Skipped summary dialog with optional GM chat whisper report.
 */

const MODULE_ID = "bakana-enhanced-tables";
const BUNDLED_WMS_TABLE_UUID = "Compendium.bakana-enhanced-tables.tables.RollTable.BETTblWildMagic0";
const ACTORS_PACK_ID = "bakana-enhanced-tables.actors";
const DEFAULT_WMS_TABLE_NAME = "Wild Magic Surge";

const bet = game.modules.get(MODULE_ID)?.api;
if (!bet) {
    ui.notifications.error("Bakana's Enhanced Tables module is not active.");
    return;
}

if (!game.user.isGM) {
    ui.notifications.warn("Only a GM can run the Table Effects Validation Walkthrough.");
    return;
}

const WMS_VERIFICATION_HINTS = {
    "1-4": "Adds 'Wild Magic: Surge Loop' (DAE v14 native macroRepeat: startEveryTurn, or MidiQOL OverTime if DAE is inactive). Advance to caster's turn in combat to verify automatic reroll ignoring 1-4.",
    "5-8": "Rolls 1d4 and spawns a friendly Modron Duodrone, Flumph, Modron Monodrone, or Unicorn nearby with a 1-min DAE cleanup effect. Use 'Run Again' to test all 4.",
    "9-12": "Adds 'Wild Magic: Regeneration' (MidiQOL OverTime healing 5 HP at turn start) + optional JB2A green heal FX.",
    "13-16": "Adds 'Wild Magic: Potent Surge' (preCheckSaves). Cast a saving-throw spell while this dialog is open to confirm target Disadvantage & auto-consumption.",
    "17-20": "Rolls 1d8 whimsical quirk (roll 2 enlarges size, roll 6 grants Perception Advantage). Use 'Run Again' to sample outcomes.",
    "21-24": "Adds 1-minute 'Wild Magic: Quickened Casting' timer effect.",
    "25-28": "Adds 'Wild Magic: Astral Jaunt' (Temporary effect lasting until end of your next turn) and hides caster token. Deleting the effect or advancing past your next turn restores visibility/position.",
    "29-32": "Adds 'Wild Magic: Maximized Spell' (postDamageRoll). Cast a damaging spell while this dialog is open to verify max damage dice & auto-consumption.",
    "33-36": "Adds 1-minute 'Wild Magic: Resistance to All' (dr.all or 13 damage types) + optional JB2A blue shield FX.",
    "37-40": "Transforms caster & token into the bundled Potted Plant via dnd5e transformInto (Incapacitated + All-Damage Vulnerability). Test taking damage before reverting (turn start or 0 HP) to verify exact HP retention.",
    "41-44": "Adds 1-minute 'Wild Magic: Blink Step' timer effect.",
    "45-48": "Adds 'Wild Magic: Vanishing Mist' (Invisible) to caster + up to 3 targeted tokens in 30 ft. Making an attack, dealing damage, or casting a spell removes it.",
    "49-52": "Adds 'Wild Magic: Spectral Shield' (+2 AC + isTargeted Magic Missile immunity). Target caster with Magic Missile to verify immunity.",
    "53-56": "Adds turn-end 'Wild Magic: Surge Haste' reminder effect and info notification.",
    "57-60": "Rolls 1d10 spontaneous spell (casts via MidiQOL if owned/in World Items; roll 4 picks a random 60-ft token for Fly; roll 9 links bundled Goat). Use 'Run Again' to sample.",
    "61-64": "Adds 1-minute 'Wild Magic: Pyre Touch' timer effect.",
    "65-68": "Adds 1-hour 'Wild Magic: Reincarnation Ward' timer effect.",
    "69-72": "Adds 'Wild Magic: Frightened' with combat-aware duration + optional JB2A fear FX.",
    "73-76": "Adds turn-end 'Wild Magic: Phase Shift' reminder effect and teleport notification.",
    "77-80": "Picks a random living token within 60 ft (other than caster) and applies 'Wild Magic: Poisoned' for 1d4 hours + optional JB2A poison puff FX.",
    "81-84": "Adds 'Wild Magic: Blinding Radiance' (DAE on/off): sets 30-ft bright light and blinds creatures ending their turn within 5 ft across consecutive rounds. Deleting AE restores original light.",
    "85-88": "Rolls 1d10 Necrotic per targeted token in 30 ft (up to 3), applies via MidiQOL (or native applyDamage), and heals caster. Target 1-3 tokens before running.",
    "89-92": "Rolls 4d10 Lightning per targeted token in 30 ft (up to 3), plays eskie.effect.chainLightning if Eskie Macro Pack is active, and applies damage. Target 1-3 tokens before running.",
    "93-96": "Applies 1-minute 'Wild Magic: Piercing Vulnerability' to caster and all living tokens within 30 ft + optional JB2A explosion FX.",
    "97-100": "Rolls 1d6 boon (1-2 heal 2d10, 3-4 restore lowest slot, 5 restore Sorcery Points, 6 apply all 8 quirks from 17-20). Use 'Run Again' to test outcomes."
};

function stripHtml(html) {
    const tmp = document.createElement("div");
    tmp.textContent = String(html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return tmp.textContent;
}

function formatRange(result) {
    const range = result?.range;
    if (!Array.isArray(range) || range.length === 0) return "?";
    const low = range[0];
    const high = range[1] ?? low;
    return low === high ? String(low) : `${low}-${high}`;
}

function getResultTitle(result) {
    const name = String(result?.name ?? "").trim();
    if (name) return name;
    const desc = stripHtml(result?.description ?? "");
    if (!desc) return `Entry ${formatRange(result)}`;
    return desc.length > 55 ? `${desc.slice(0, 52)}...` : desc;
}

function testImageLoad(src) {
    if (!src) return Promise.resolve(true);
    return new Promise((resolve) => {
        const img = new Image();
        const timer = setTimeout(() => resolve(false), 3000);
        img.onload = () => {
            clearTimeout(timer);
            resolve(true);
        };
        img.onerror = () => {
            clearTimeout(timer);
            resolve(false);
        };
        img.src = src;
    });
}

async function runPreflightCheck(table) {
    const issues = [];
    let linkedCount = 0;
    let verifiedCallbacks = 0;
    let verifiedActors = 0;
    const checkedImages = new Map();

    const checkImg = async (src, ownerLabel) => {
        if (!src) return;
        if (!checkedImages.has(src)) {
            checkedImages.set(src, await testImageLoad(src));
        }
        if (!checkedImages.get(src)) {
            issues.push(`Broken image "${src}" on ${ownerLabel}`);
        }
    };

    const results = Array.from(table.results ?? []).sort((a, b) => (a.range?.[0] ?? 0) - (b.range?.[0] ?? 0));
    const macroUuidRe = /Compendium\.bakana-enhanced-tables\.action-macros\.Macro\.([A-Za-z0-9]+)/g;
    const actorUuidRe = /Compendium\.bakana-enhanced-tables\.actors\.Actor\.([A-Za-z0-9]+)/g;
    const actorIdRe = /actorId:\s*"([A-Za-z0-9]{16})"/g;

    const seenCallbackUuids = new Set();
    const seenActorIds = new Set();

    await checkImg(table.img, `RollTable "${table.name}"`);

    for (const result of results) {
        const rangeLabel = formatRange(result);
        const label = `[${rangeLabel}] ${getResultTitle(result)}`;
        await checkImg(result.img, `TableResult ${label}`);

        const macroUuid = result.getFlag?.(MODULE_ID, "macroUuid") ?? "";
        if (!macroUuid) {
            issues.push(`No macro linked on ${label}`);
            continue;
        }

        const macroDoc = await foundry.utils.fromUuid(macroUuid);
        if (!macroDoc) {
            issues.push(`Missing linked macro "${macroUuid}" on ${label}`);
            continue;
        }

        linkedCount++;
        await checkImg(macroDoc.img, `Macro "${macroDoc.name}"`);

        const command = String(macroDoc.command ?? "");
        for (const match of command.matchAll(macroUuidRe)) {
            seenCallbackUuids.add(match[0]);
        }
        for (const match of command.matchAll(actorUuidRe)) {
            seenActorIds.add(match[1]);
        }
        for (const match of command.matchAll(actorIdRe)) {
            seenActorIds.add(match[1]);
        }
    }

    for (const cbUuid of seenCallbackUuids) {
        const cbDoc = await foundry.utils.fromUuid(cbUuid);
        if (!cbDoc) {
            issues.push(`Missing referenced callback macro "${cbUuid}"`);
        } else {
            verifiedCallbacks++;
            await checkImg(cbDoc.img, `Callback Macro "${cbDoc.name}"`);
        }
    }

    const actorsPack = game.packs?.get(ACTORS_PACK_ID);
    for (const actorId of seenActorIds) {
        const actorDoc = actorsPack ? await actorsPack.getDocument(actorId) : null;
        if (!actorDoc) {
            issues.push(`Missing bundled Actor "${actorId}" in ${ACTORS_PACK_ID}`);
        } else {
            verifiedActors++;
            await checkImg(actorDoc.img, `Actor "${actorDoc.name}"`);
            await checkImg(actorDoc.prototypeToken?.texture?.src, `Prototype Token "${actorDoc.name}"`);
            for (const item of actorDoc.items ?? []) {
                await checkImg(item.img, `Item "${item.name}" on "${actorDoc.name}"`);
            }
        }
    }

    return {
        totalEntries: results.length,
        linkedCount,
        verifiedCallbacks,
        verifiedActors,
        checkedImagesCount: checkedImages.size,
        issues
    };
}

function captureWorldSnapshot(casterToken, targetTokens) {
    const trackedActors = new Map();
    const recordActor = (a) => {
        if (!a || trackedActors.has(a.id)) return;
        const spells = {};
        if (a.system?.spells) {
            for (let lvl = 1; lvl <= 9; lvl++) {
                const slot = a.system.spells[`spell${lvl}`];
                if (slot) spells[`spell${lvl}`] = slot.value;
            }
        }
        trackedActors.set(a.id, {
            actor: a,
            hpValue: a.system?.attributes?.hp?.value ?? null,
            spells,
            effectIds: new Set(Array.from(a.effects ?? []).map((e) => e.id))
        });
    };

    if (casterToken?.actor) recordActor(casterToken.actor);
    for (const t of targetTokens) {
        if (t?.actor) recordActor(t.actor);
    }
    for (const t of canvas?.tokens?.placeables ?? []) {
        if (t?.actor) recordActor(t.actor);
    }

    const casterLight = casterToken?.document?.light?.toObject
        ? casterToken.document.light.toObject()
        : (casterToken?.document?.light ? foundry.utils.deepClone(casterToken.document.light) : null);

    return {
        sceneTokenIds: new Set(Array.from(canvas?.scene?.tokens ?? []).map((t) => t.id)),
        trackedActors,
        casterTokenState: casterToken?.document
            ? {
                id: casterToken.document.id,
                x: casterToken.document.x,
                y: casterToken.document.y,
                hidden: Boolean(casterToken.document.hidden),
                light: casterLight
            }
            : null
    };
}

function diffWorldSnapshot(snapshot, casterToken) {
    const addedEffects = [];
    for (const [, entry] of snapshot.trackedActors) {
        for (const eff of entry.actor.effects ?? []) {
            if (!entry.effectIds.has(eff.id)) {
                addedEffects.push({ actor: entry.actor, effect: eff });
            }
        }
    }

    const spawnedTokens = [];
    for (const tokenDoc of canvas?.scene?.tokens ?? []) {
        if (!snapshot.sceneTokenIds.has(tokenDoc.id)) {
            spawnedTokens.push(tokenDoc);
        }
    }

    const tokenChanges = [];
    const liveCasterDoc = snapshot.casterTokenState?.id
        ? (canvas?.scene?.tokens?.get(snapshot.casterTokenState.id) ?? casterToken?.document)
        : casterToken?.document;

    if (liveCasterDoc?.actor && !snapshot.trackedActors.has(liveCasterDoc.actor.id)) {
        tokenChanges.push(`Transformed actor: ${liveCasterDoc.actor.name}`);
        for (const eff of liveCasterDoc.actor.effects ?? []) {
            if (eff.getFlag?.(MODULE_ID, "wildMagicSurge")) {
                addedEffects.push({ actor: liveCasterDoc.actor, effect: eff });
            }
        }
    }

    if (snapshot.casterTokenState && liveCasterDoc) {
        const before = snapshot.casterTokenState;
        const after = liveCasterDoc;
        if (Boolean(after.hidden) !== before.hidden) {
            tokenChanges.push(`Hidden: ${before.hidden} -> ${Boolean(after.hidden)}`);
        }
        const beforeBright = before.light?.bright ?? 0;
        const afterBright = after.light?.bright ?? 0;
        if (afterBright !== beforeBright) {
            tokenChanges.push(`Bright light: ${beforeBright} ft -> ${afterBright} ft`);
        }
        if (after.x !== before.x || after.y !== before.y) {
            tokenChanges.push(`Position moved (${before.x},${before.y}) -> (${after.x},${after.y})`);
        }
    }

    const hpChanges = [];
    for (const [, entry] of snapshot.trackedActors) {
        const currentHp = entry.actor.system?.attributes?.hp?.value ?? null;
        if (entry.hpValue !== null && currentHp !== null && currentHp !== entry.hpValue) {
            hpChanges.push(`${entry.actor.name} HP: ${entry.hpValue} -> ${currentHp}`);
        }
    }

    return { addedEffects, spawnedTokens, tokenChanges, hpChanges };
}

async function cleanupWorldSnapshot(snapshot, casterToken) {
    // 1. Delete newly created ActiveEffects first so DAE "off" callbacks execute naturally
    //    (including on a newly created polymorphed actor such as Potted Plant).
    const liveCasterDoc = snapshot.casterTokenState?.id
        ? (canvas?.scene?.tokens?.get(snapshot.casterTokenState.id) ?? casterToken?.document)
        : casterToken?.document;

    if (liveCasterDoc?.actor && !snapshot.trackedActors.has(liveCasterDoc.actor.id)) {
        const wmEffects = Array.from(liveCasterDoc.actor.effects ?? [])
            .filter((e) => e.getFlag?.(MODULE_ID, "wildMagicSurge"))
            .map((e) => e.id);
        if (wmEffects.length > 0) {
            await liveCasterDoc.actor.deleteEmbeddedDocuments("ActiveEffect", wmEffects);
        }
    }

    for (const [, entry] of snapshot.trackedActors) {
        const toDelete = [];
        for (const eff of entry.actor.effects ?? []) {
            if (!entry.effectIds.has(eff.id)) {
                toDelete.push(eff.id);
            }
        }
        if (toDelete.length > 0) {
            await entry.actor.deleteEmbeddedDocuments("ActiveEffect", toDelete);
        }
    }

    // Give DAE macro.execute("off") hooks a moment to finish cleanup cleanly.
    await new Promise((resolve) => setTimeout(resolve, 350));

    // If the caster is still polymorphed (e.g. DAE inactive), revert to original form cleanly.
    const postCleanupCasterDoc = snapshot.casterTokenState?.id
        ? (canvas?.scene?.tokens?.get(snapshot.casterTokenState.id) ?? casterToken?.document)
        : casterToken?.document;
    if (postCleanupCasterDoc?.actor?.isPolymorphed && postCleanupCasterDoc.actor.revertOriginalForm) {
        await postCleanupCasterDoc.actor.revertOriginalForm({ renderSheet: false });
        await new Promise((resolve) => setTimeout(resolve, 200));
    }

    // 2. Remove any temporary tokens still remaining on the active scene.
    if (canvas?.scene) {
        const remainingSpawnedIds = [];
        for (const tokenDoc of canvas.scene.tokens ?? []) {
            if (!snapshot.sceneTokenIds.has(tokenDoc.id)) {
                remainingSpawnedIds.push(tokenDoc.id);
            }
        }
        if (remainingSpawnedIds.length > 0) {
            await canvas.scene.deleteEmbeddedDocuments("Token", remainingSpawnedIds);
        }
    }

    // 3. Restore caster token visibility, position, and lighting if still altered.
    if (snapshot.casterTokenState && casterToken?.document) {
        const before = snapshot.casterTokenState;
        const update = {};
        if (Boolean(casterToken.document.hidden) !== before.hidden) update.hidden = before.hidden;
        if (casterToken.document.x !== before.x) update.x = before.x;
        if (casterToken.document.y !== before.y) update.y = before.y;
        if (before.light) {
            const curBright = casterToken.document.light?.bright ?? 0;
            const curDim = casterToken.document.light?.dim ?? 0;
            if (curBright !== (before.light.bright ?? 0) || curDim !== (before.light.dim ?? 0)) {
                update.light = before.light;
            }
        }
        if (Object.keys(update).length > 0) {
            await casterToken.document.update(update);
        }
    }

    // 4. Restore modified HP and spell slots on tracked actors.
    for (const [, entry] of snapshot.trackedActors) {
        const updates = {};
        const curHp = entry.actor.system?.attributes?.hp?.value ?? null;
        if (entry.hpValue !== null && curHp !== null && curHp !== entry.hpValue) {
            updates["system.attributes.hp.value"] = entry.hpValue;
        }
        for (const [slotKey, origVal] of Object.entries(entry.spells)) {
            const curVal = entry.actor.system?.spells?.[slotKey]?.value;
            if (curVal !== undefined && curVal !== origVal) {
                updates[`system.spells.${slotKey}.value`] = origVal;
            }
        }
        if (Object.keys(updates).length > 0) {
            await entry.actor.update(updates);
        }
    }
}

// Build candidate RollTable list (World Tables + bundled Wild Magic Surge fallback)
const tableChoices = [...game.tables.contents]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((t) => ({ uuid: t.uuid, label: `${t.name} (World Table)` }));

const bundledWms = await foundry.utils.fromUuid(BUNDLED_WMS_TABLE_UUID);
if (bundledWms) {
    tableChoices.push({
        uuid: bundledWms.uuid,
        label: `${bundledWms.name} (BET - Tables Compendium)`
    });
}

if (tableChoices.length === 0) {
    ui.notifications.warn("No RollTables found to validate.");
    return;
}

const defaultTableUuid =
    game.tables.getName(DEFAULT_WMS_TABLE_NAME)?.uuid ??
    bundledWms?.uuid ??
    tableChoices[0].uuid;

const controlledToken = canvas?.tokens?.controlled?.[0] ?? null;
const activeTargets = Array.from(game.user.targets ?? []);

// 1. Setup Dialog
const setupContent = document.createElement("div");

const introP = document.createElement("p");
introP.textContent = "Step through every table entry deterministically to validate linked macros, ActiveEffects, callbacks, and assets.";
setupContent.appendChild(introP);

const statusP = document.createElement("p");
statusP.textContent = controlledToken
    ? `Selected Caster Token: ${controlledToken.name} | Targets: ${activeTargets.length}`
    : "Warning: No token is currently controlled on the canvas. Select a test caster token (and optional target tokens) for full effect testing.";
setupContent.appendChild(statusP);

const tableGroup = document.createElement("div");
tableGroup.className = "form-group";
const tableLabel = document.createElement("label");
tableLabel.setAttribute("for", "bet-val-table");
tableLabel.textContent = "Rollable Table";
tableGroup.appendChild(tableLabel);

const tableSelect = document.createElement("select");
tableSelect.id = "bet-val-table";
tableSelect.name = "tableUuid";
for (const choice of tableChoices) {
    const opt = document.createElement("option");
    opt.value = choice.uuid;
    opt.textContent = choice.label;
    if (choice.uuid === defaultTableUuid) opt.selected = true;
    tableSelect.appendChild(opt);
}
tableGroup.appendChild(tableSelect);
setupContent.appendChild(tableGroup);

const startGroup = document.createElement("div");
startGroup.className = "form-group";
const startLabel = document.createElement("label");
startLabel.setAttribute("for", "bet-val-start");
startLabel.textContent = "Start At Entry # (1-based)";
startGroup.appendChild(startLabel);
const startInput = document.createElement("input");
startInput.id = "bet-val-start";
startInput.type = "number";
startInput.name = "startIndex";
startInput.min = "1";
startInput.step = "1";
startInput.value = "1";
startGroup.appendChild(startInput);
setupContent.appendChild(startGroup);

const cleanupGroup = document.createElement("div");
cleanupGroup.className = "form-group";
const cleanupLabel = document.createElement("label");
cleanupLabel.setAttribute("for", "bet-val-cleanup");
cleanupLabel.textContent = "Auto-clean effects, tokens & HP between steps";
cleanupGroup.appendChild(cleanupLabel);
const cleanupCheck = document.createElement("input");
cleanupCheck.id = "bet-val-cleanup";
cleanupCheck.type = "checkbox";
cleanupCheck.name = "autoCleanup";
cleanupCheck.checked = true;
cleanupGroup.appendChild(cleanupCheck);
setupContent.appendChild(cleanupGroup);

const setupChoice = await foundry.applications.api.DialogV2.wait({
    window: { title: "BET — Table Effects Validation Walkthrough" },
    content: setupContent,
    modal: false,
    buttons: [
        {
            action: "start",
            label: "Run Preflight & Start",
            icon: "fa-solid fa-play",
            default: true,
            callback: (_event, button) => {
                const parsedStart = Number(button.form.elements.startIndex.value);
                const startIndex = Number.isFinite(parsedStart) && parsedStart >= 1 ? Math.floor(parsedStart) : 1;
                return {
                    action: "start",
                    tableUuid: button.form.elements.tableUuid.value,
                    startIndex,
                    autoCleanup: Boolean(button.form.elements.autoCleanup.checked)
                };
            }
        },
        {
            action: "preflightOnly",
            label: "Preflight Check Only",
            icon: "fa-solid fa-stethoscope",
            callback: (_event, button) => ({
                action: "preflightOnly",
                tableUuid: button.form.elements.tableUuid.value,
                startIndex: 1,
                autoCleanup: true
            })
        },
        {
            action: "cancel",
            label: "Cancel",
            icon: "fa-solid fa-xmark",
            callback: () => null
        }
    ],
    rejectClose: false
});

if (!setupChoice) return;

const selectedTable = await foundry.utils.fromUuid(setupChoice.tableUuid);
if (!selectedTable) {
    ui.notifications.error(`Could not load RollTable "${setupChoice.tableUuid}".`);
    return;
}

// 2. Run Preflight Asset & Link Check
const preflight = await runPreflightCheck(selectedTable);
const preflightContent = document.createElement("div");

const pfSummary = document.createElement("p");
pfSummary.textContent =
    `Table: ${selectedTable.name} | Entries: ${preflight.totalEntries} | Linked Macros: ${preflight.linkedCount} | Callbacks: ${preflight.verifiedCallbacks} | Bundled Actors: ${preflight.verifiedActors} | Images Verified: ${preflight.checkedImagesCount}`;
preflightContent.appendChild(pfSummary);

const modStatus = [
    ["dae", "DAE"],
    ["midi-qol", "MidiQOL"],
    ["sequencer", "Sequencer"]
].map(([id, label]) => `${label}: ${game.modules.get(id)?.active ? "Active" : "Inactive"}`).join(" | ");
const pfMods = document.createElement("p");
pfMods.textContent = `Automation Modules — ${modStatus}`;
preflightContent.appendChild(pfMods);

if (preflight.issues.length === 0) {
    const okP = document.createElement("p");
    okP.textContent = "Preflight PASSED: All linked macros, callback UUIDs, bundled actors, and image paths resolved cleanly.";
    preflightContent.appendChild(okP);
} else {
    const warnP = document.createElement("p");
    warnP.textContent = `Preflight found ${preflight.issues.length} issue(s):`;
    preflightContent.appendChild(warnP);

    const issueList = document.createElement("ul");
    for (const issue of preflight.issues) {
        const li = document.createElement("li");
        li.textContent = issue;
        issueList.appendChild(li);
    }
    preflightContent.appendChild(issueList);
}

const pfAction = await foundry.applications.api.DialogV2.wait({
    window: { title: `Preflight Report — ${selectedTable.name}` },
    content: preflightContent,
    modal: false,
    buttons: setupChoice.action === "preflightOnly"
        ? [
            { action: "begin", label: "Continue to Walkthrough", icon: "fa-solid fa-play" },
            { action: "close", label: "Close", icon: "fa-solid fa-check", default: true }
        ]
        : [
            { action: "begin", label: "Begin Walkthrough", icon: "fa-solid fa-play", default: true },
            { action: "close", label: "Stop Here", icon: "fa-solid fa-xmark" }
        ],
    rejectClose: false
});

if (pfAction !== "begin") return;

// 3. Step-by-Step Interactive Walkthrough
const sortedResults = Array.from(selectedTable.results ?? []).sort(
    (a, b) => (a.range?.[0] ?? 0) - (b.range?.[0] ?? 0)
);

const reportRows = sortedResults.map((r) => ({
    range: formatRange(r),
    title: getResultTitle(r),
    status: "PENDING",
    note: ""
}));

let idx = Math.min(Math.max(0, setupChoice.startIndex - 1), sortedResults.length - 1);
const autoCleanup = setupChoice.autoCleanup;

const executeStepEntry = async (entry, casterToken, targets) => {
    const rollVal = entry.range?.[0] ?? 1;
    const forcedRoll = await new Roll(String(rollVal)).evaluate();
    await bet.rollTable(selectedTable, {
        caster: casterToken ?? game.user.character ?? null,
        token: casterToken,
        actor: casterToken?.actor ?? game.user.character ?? null,
        targets,
        args: { validationWalkthrough: true, forcedRoll: rollVal },
        drawOptions: {
            roll: forcedRoll,
            displayChat: true
        }
    });
};

while (idx >= 0 && idx < sortedResults.length) {
    const entry = sortedResults[idx];
    const rangeLabel = formatRange(entry);
    const title = getResultTitle(entry);
    const macroUuid = entry.getFlag?.(MODULE_ID, "macroUuid") ?? "";
    const linkedMacro = macroUuid ? await foundry.utils.fromUuid(macroUuid) : null;
    const hint = WMS_VERIFICATION_HINTS[rangeLabel] ?? "Verify chat output, ActiveEffects, and any custom macro side effects.";

    const currentCaster = canvas?.tokens?.controlled?.[0] ?? controlledToken;
    const currentTargets = Array.from(game.user.targets ?? []);

    // Pre-run prompt
    const preContent = document.createElement("div");

    const heading = document.createElement("p");
    const headingStrong = document.createElement("strong");
    headingStrong.textContent = `Step ${idx + 1} / ${sortedResults.length} — [${rangeLabel}] ${title}`;
    heading.appendChild(headingStrong);
    preContent.appendChild(heading);

    const descP = document.createElement("p");
    descP.textContent = stripHtml(entry.description ?? "");
    preContent.appendChild(descP);

    const metaP = document.createElement("p");
    metaP.textContent = `Linked Macro: ${linkedMacro ? linkedMacro.name : (macroUuid ? `MISSING (${macroUuid})` : "None")} | Caster: ${currentCaster?.name ?? "None"} | Targets: ${currentTargets.length}`;
    preContent.appendChild(metaP);

    const hintP = document.createElement("p");
    const hintStrong = document.createElement("strong");
    hintStrong.textContent = "What to verify: ";
    hintP.appendChild(hintStrong);
    hintP.appendChild(document.createTextNode(hint));
    preContent.appendChild(hintP);

    const jumpGroup = document.createElement("div");
    jumpGroup.className = "form-group";
    const jumpLabel = document.createElement("label");
    jumpLabel.setAttribute("for", "bet-val-jump");
    jumpLabel.textContent = "Jump to step";
    jumpGroup.appendChild(jumpLabel);
    const jumpSelect = document.createElement("select");
    jumpSelect.id = "bet-val-jump";
    jumpSelect.name = "jumpIndex";
    for (let j = 0; j < sortedResults.length; j++) {
        const opt = document.createElement("option");
        opt.value = String(j);
        opt.textContent = `${j + 1}. [${formatRange(sortedResults[j])}] ${getResultTitle(sortedResults[j])} (${reportRows[j].status})`;
        if (j === idx) opt.selected = true;
        jumpSelect.appendChild(opt);
    }
    jumpGroup.appendChild(jumpSelect);
    preContent.appendChild(jumpGroup);

    const preDecision = await foundry.applications.api.DialogV2.wait({
        window: { title: `Validate [${rangeLabel}] (${idx + 1}/${sortedResults.length})` },
        content: preContent,
        modal: false,
        buttons: [
            {
                action: "run",
                label: "Run Effect",
                icon: "fa-solid fa-bolt",
                default: true,
                callback: () => ({ action: "run" })
            },
            {
                action: "skip",
                label: "Skip",
                icon: "fa-solid fa-forward",
                callback: () => ({ action: "skip" })
            },
            {
                action: "jump",
                label: "Jump",
                icon: "fa-solid fa-arrows-turn-right",
                callback: (_event, button) => ({
                    action: "jump",
                    targetIndex: Number(button.form.elements.jumpIndex.value)
                })
            },
            {
                action: "stop",
                label: "Summary",
                icon: "fa-solid fa-flag-checkered",
                callback: () => ({ action: "stop" })
            }
        ],
        rejectClose: false
    });

    if (!preDecision || preDecision.action === "stop") break;
    if (preDecision.action === "skip") {
        reportRows[idx].status = "SKIPPED";
        idx++;
        continue;
    }
    if (preDecision.action === "jump") {
        const nextIdx = Number.isFinite(preDecision.targetIndex) ? preDecision.targetIndex : idx;
        idx = Math.min(Math.max(0, nextIdx), sortedResults.length - 1);
        continue;
    }

    // Execute step & enter verification sub-loop (supports "Run Again" for random sub-tables)
    let snapshot = captureWorldSnapshot(currentCaster, currentTargets);
    let stayOnStep = true;
    let stopAll = false;

    while (stayOnStep) {
        let runError = null;
        const stepCaster = canvas?.tokens?.controlled?.[0] ?? currentCaster;
        const stepTargets = Array.from(game.user.targets ?? []);

        try {
            await executeStepEntry(entry, stepCaster, stepTargets);
        } catch (err) {
            runError = err?.message ?? String(err);
        }

        const diff = diffWorldSnapshot(snapshot, stepCaster);

        const verifyContent = document.createElement("div");

        const titleP = document.createElement("p");
        const titleStrong = document.createElement("strong");
        titleStrong.textContent = `Executed [${rangeLabel}] ${title} (${idx + 1}/${sortedResults.length})`;
        titleP.appendChild(titleStrong);
        verifyContent.appendChild(titleP);

        const execStatus = document.createElement("p");
        execStatus.textContent = runError
            ? `Execution Error: ${runError}`
            : "Execution Status: Completed without uncaught errors.";
        verifyContent.appendChild(execStatus);

        const obsHeader = document.createElement("p");
        const obsStrong = document.createElement("strong");
        obsStrong.textContent = "Observed Changes:";
        obsHeader.appendChild(obsStrong);
        verifyContent.appendChild(obsHeader);

        const obsList = document.createElement("ul");
        const addObs = (text) => {
            const li = document.createElement("li");
            li.textContent = text;
            obsList.appendChild(li);
        };

        if (diff.addedEffects.length > 0) {
            for (const item of diff.addedEffects) {
                addObs(`ActiveEffect added on ${item.actor.name}: "${item.effect.name}"`);
            }
        }
        if (diff.spawnedTokens.length > 0) {
            addObs(`Spawned token(s) on scene: ${diff.spawnedTokens.map((t) => t.name).join(", ")}`);
        }
        for (const tc of diff.tokenChanges) {
            addObs(`Caster token: ${tc}`);
        }
        for (const hc of diff.hpChanges) {
            addObs(hc);
        }
        if (obsList.children.length === 0) {
            addObs("No persistent ActiveEffects, tokens, or HP deltas detected (chat/notification-only effect or no targets selected).");
        }
        verifyContent.appendChild(obsList);

        const verifyHintP = document.createElement("p");
        const vhStrong = document.createElement("strong");
        vhStrong.textContent = "Checklist: ";
        verifyHintP.appendChild(vhStrong);
        verifyHintP.appendChild(document.createTextNode(hint));
        verifyContent.appendChild(verifyHintP);

        const noteGroup = document.createElement("div");
        noteGroup.className = "form-group";
        const noteLabel = document.createElement("label");
        noteLabel.setAttribute("for", "bet-val-note");
        noteLabel.textContent = "Optional Note (saved on Pass or Flag)";
        noteGroup.appendChild(noteLabel);
        const noteInput = document.createElement("input");
        noteInput.id = "bet-val-note";
        noteInput.type = "text";
        noteInput.name = "note";
        noteInput.value = runError ? runError : (reportRows[idx].note ?? "");
        noteGroup.appendChild(noteInput);
        verifyContent.appendChild(noteGroup);

        const verifyDecision = await foundry.applications.api.DialogV2.wait({
            window: { title: `Verify [${rangeLabel}] (${idx + 1}/${sortedResults.length})` },
            content: verifyContent,
            modal: false,
            buttons: [
                {
                    action: "pass",
                    label: autoCleanup ? "Pass (Clean & Next)" : "Pass (Next)",
                    icon: "fa-solid fa-check",
                    default: true,
                    callback: (_event, button) => ({
                        action: "pass",
                        note: button.form.elements.note.value.trim()
                    })
                },
                {
                    action: "rerun",
                    label: "Run Again",
                    icon: "fa-solid fa-rotate-right",
                    callback: () => ({ action: "rerun" })
                },
                {
                    action: "flag",
                    label: "Flag Issue",
                    icon: "fa-solid fa-triangle-exclamation",
                    callback: (_event, button) => ({
                        action: "flag",
                        note: button.form.elements.note.value.trim()
                    })
                },
                {
                    action: "prev",
                    label: "Previous",
                    icon: "fa-solid fa-backward",
                    callback: () => ({ action: "prev" })
                },
                {
                    action: "stop",
                    label: "Summary",
                    icon: "fa-solid fa-flag-checkered",
                    callback: (_event, button) => ({
                        action: "stop",
                        note: button.form.elements.note.value.trim()
                    })
                }
            ],
            rejectClose: false
        });

        if (autoCleanup) {
            await cleanupWorldSnapshot(snapshot, stepCaster);
        }

        if (!verifyDecision || verifyDecision.action === "stop") {
            if (verifyDecision?.note) reportRows[idx].note = verifyDecision.note;
            stayOnStep = false;
            stopAll = true;
        } else if (verifyDecision.action === "rerun") {
            snapshot = captureWorldSnapshot(stepCaster, stepTargets);
        } else if (verifyDecision.action === "pass") {
            reportRows[idx].status = "PASS";
            reportRows[idx].note = verifyDecision.note;
            stayOnStep = false;
            idx++;
        } else if (verifyDecision.action === "flag") {
            reportRows[idx].status = "FLAGGED";
            reportRows[idx].note = verifyDecision.note ? verifyDecision.note : "Flagged by GM";
            stayOnStep = false;
            idx++;
        } else if (verifyDecision.action === "prev") {
            stayOnStep = false;
            idx = Math.max(0, idx - 1);
        }
    }

    if (stopAll) break;
}

// 4. Final Summary Dialog + Optional GM Chat Report
const passCount = reportRows.filter((r) => r.status === "PASS").length;
const flagCount = reportRows.filter((r) => r.status === "FLAGGED").length;
const skipCount = reportRows.filter((r) => r.status === "SKIPPED").length;
const pendingCount = reportRows.filter((r) => r.status === "PENDING").length;

const summaryContent = document.createElement("div");

const countsP = document.createElement("p");
const countsStrong = document.createElement("strong");
countsStrong.textContent = `Summary for "${selectedTable.name}": ${passCount} Passed | ${flagCount} Flagged | ${skipCount} Skipped | ${pendingCount} Not Run`;
countsP.appendChild(countsStrong);
summaryContent.appendChild(countsP);

const summaryList = document.createElement("ul");
for (const row of reportRows) {
    if (row.status === "PENDING") continue;
    const li = document.createElement("li");
    const noteSuffix = row.note ? ` — ${row.note}` : "";
    li.textContent = `[${row.range}] ${row.title}: ${row.status}${noteSuffix}`;
    summaryList.appendChild(li);
}
if (summaryList.children.length > 0) {
    summaryContent.appendChild(summaryList);
}

const finalAction = await foundry.applications.api.DialogV2.wait({
    window: { title: `Validation Summary — ${selectedTable.name}` },
    content: summaryContent,
    modal: false,
    buttons: [
        {
            action: "whisper",
            label: "Post GM Chat Report",
            icon: "fa-solid fa-comment-dots",
            default: true
        },
        {
            action: "close",
            label: "Close",
            icon: "fa-solid fa-check"
        }
    ],
    rejectClose: false
});

if (finalAction === "whisper") {
    const gmIds = game.users.contents.filter((u) => u.isGM).map((u) => u.id);
    const itemsHtml = reportRows
        .filter((r) => r.status !== "PENDING")
        .map((r) => {
            const safeRange = foundry.utils.escapeHTML(r.range);
            const safeTitle = foundry.utils.escapeHTML(r.title);
            const safeStatus = foundry.utils.escapeHTML(r.status);
            const safeNote = r.note ? ` — ${foundry.utils.escapeHTML(r.note)}` : "";
            return `<li><strong>[${safeRange}] ${safeTitle}:</strong> ${safeStatus}${safeNote}</li>`;
        })
        .join("");

    await ChatMessage.create({
        whisper: gmIds,
        speaker: { alias: "BET Validator" },
        content: `<div class="dnd5e chat-card"><p><strong>Validation Report — ${foundry.utils.escapeHTML(selectedTable.name)}</strong><br/>${passCount} Passed · ${flagCount} Flagged · ${skipCount} Skipped · ${pendingCount} Not Run</p><ul>${itemsHtml}</ul></div>`
    });
}
