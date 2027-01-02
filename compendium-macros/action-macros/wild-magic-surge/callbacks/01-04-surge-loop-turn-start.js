/**
 * Wild Magic: Surge Loop (Turn Start)
 * Triggered automatically by DAE v14 native macroRepeat ("startEveryTurn") or MidiQOL OverTime (turn=start).
 * Rolls on the Wild Magic Surge table, ignoring results 1-4.
 */

// When driven by DAE macro.execute + macroRepeat, ignore initial "on" and final "off" hooks.
if (args?.[0] === "on" || args?.[0] === "off") return;

const SURGE_TABLE_NAME = "Wild Magic Surge";
const BUNDLED_SURGE_TABLE_UUID = "Compendium.bakana-enhanced-tables.tables.RollTable.BETTblWildMagic0";
const IGNORED_MIN = 1;
const IGNORED_MAX = 4;

const lastArg = args?.[args.length - 1];
const targetActor = actor ?? (lastArg?.actorUuid ? await foundry.utils.fromUuid(lastArg.actorUuid) : null);
if (!targetActor) return;

let surgeTable = game.tables.getName(SURGE_TABLE_NAME);
if (!surgeTable) {
    surgeTable = await foundry.utils.fromUuid(BUNDLED_SURGE_TABLE_UUID);
}
if (!surgeTable) {
    ui.notifications.warn(`[Wild Magic Loop] Could not find RollTable "${SURGE_TABLE_NAME}".`);
    return;
}

const formula = surgeTable.formula ? surgeTable.formula : "1d100";
let roll;
let attempts = 0;
do {
    roll = await new Roll(formula).evaluate();
    attempts++;
} while (roll.total >= IGNORED_MIN && roll.total <= IGNORED_MAX && attempts < 20);

const betApi = game.modules.get("bakana-enhanced-tables")?.api;
const tokenDoc = lastArg?.tokenUuid ? await foundry.utils.fromUuid(lastArg.tokenUuid) : null;
const casterToken =
    token ??
    tokenDoc?.object ??
    targetActor.getActiveTokens(true, false)?.[0] ??
    null;

if (betApi?.rollTable) {
    await betApi.rollTable(surgeTable, {
        caster: casterToken ?? targetActor,
        token: casterToken,
        actor: targetActor,
        args: {
            reason: "surgeLoop",
            ignoredRange: [IGNORED_MIN, IGNORED_MAX]
        },
        drawOptions: {
            displayChat: true,
            roll
        }
    });
} else {
    await surgeTable.draw({ displayChat: true, roll });
}
