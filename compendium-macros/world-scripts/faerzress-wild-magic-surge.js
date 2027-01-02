/**
 * [Faerzress] Wild Magic Surge (World Script)
 * Out of the Abyss Faerzress Surge — Foundry v13 / v14 (Midi-QOL or native dnd5e)
 *
 * Companion Macro Bar Script:
 *   "[Faerzress] Wild Magic Surge - Threshold Adjuster"
 *
 * Behavior:
 *   - Fires when a spell is cast (Midi-QOL `midi-qol.RollComplete`, or native `dnd5e.postUseActivity` if Midi-QOL is inactive).
 *   - Skips execution if a RollTable macro is already running (`bakanaEnhancedTables.isRunningTableMacro()`)
 *     so spells cast by a Wild Magic Surge macro do not recursively trigger another surge.
 *   - Rolls 1d20 against the active scene's `world.faerzressThreshold` flag (default: 1 = 5% RAW; 0 = disabled).
 *   - Draws from the "Wild Magic Surge" RollTable, passing the triggering token/actor as `caster` into any entry macro.
 */

const SURGE_TABLE_NAME = "Wild Magic Surge";
const BUNDLED_SURGE_TABLE_UUID = "Compendium.bakana-enhanced-tables.tables.RollTable.BETTblWildMagic0";
const SCENE_FLAG_KEY = "faerzressThreshold";

// Optional: Set to a specific scene name to restrict Faerzress surges to one encounter (null = all scenes).
const RESTRICT_TO_SCENE_NAME = null;

async function handleFaerzressSpellCast({ item, actor, token }) {
    // Run only on the active GM client to prevent duplicate triggers across connected GMs/players.
    if (!game.user.isActiveGM) return;

    // Prevent recursive surge checks when a RollTable macro itself casts a spell.
    const bet = game.modules.get("bakana-enhanced-tables")?.api;
    if (bet?.isRunningTableMacro()) return;

    // Only react to spells.
    if (item?.type !== "spell") return;
    if (!actor) return;

    const scene = canvas.scene;
    if (!scene) return;
    if (RESTRICT_TO_SCENE_NAME && scene.name !== RESTRICT_TO_SCENE_NAME) return;

    // Default RAW is 1 (5% chance on a d20). Adjust mid-fight with:
    // "[Faerzress] Wild Magic Surge - Threshold Adjuster"
    const threshold = scene.getFlag("world", SCENE_FLAG_KEY) ?? 1;
    if (threshold <= 0) return;

    const triggerRoll = await new Roll("1d20").evaluate();
    if (triggerRoll.total > threshold) return;

    const casterToken = token ?? actor.getActiveTokens(true, false)?.[0] ?? null;
    let surgeTable = game.tables.getName(SURGE_TABLE_NAME);
    if (!surgeTable) {
        surgeTable = await foundry.utils.fromUuid(BUNDLED_SURGE_TABLE_UUID);
    }

    if (surgeTable) {
        if (bet?.rollTable) {
            await bet.rollTable(surgeTable, {
                caster: casterToken ?? actor,
                token: casterToken,
                actor,
                args: {
                    item,
                    itemName: item.name,
                    triggerRoll: triggerRoll.total,
                    threshold
                },
                drawOptions: { displayChat: true }
            });
        } else {
            await surgeTable.draw({ displayChat: true });
        }
        return;
    }

    const safeActorName = foundry.utils.escapeHTML(actor.name);
    const safeItemName = foundry.utils.escapeHTML(item.name);
    const safeTableName = foundry.utils.escapeHTML(SURGE_TABLE_NAME);

    await ChatMessage.create({
        speaker: { alias: "Faerzress" },
        content: `<b>Faerzress Surge!</b> ${safeActorName} rolled a <b>${triggerRoll.total}</b> casting <i>${safeItemName}</i>! (Create a RollTable named <b>${safeTableName}</b> to auto-roll the effect.)`
    });

    if (game.modules.get("eskie-macros")?.active && casterToken) {
        eskie.effect.emote.surprised.play(casterToken, { duration: 4000 });
    }
}

if (game.modules.get("midi-qol")?.active) {
    Hooks.on("midi-qol.RollComplete", async (workflow) => {
        const item = workflow?.item ?? null;
        const actor = workflow?.actor ?? null;
        const token = workflow?.token ?? null;
        await handleFaerzressSpellCast({ item, actor, token });
    });
} else {
    Hooks.on("dnd5e.postUseActivity", async (activity) => {
        const item = activity?.item ?? null;
        const actor = item?.actor ?? null;
        const token = actor?.getActiveTokens?.(true, false)?.[0] ?? null;
        await handleFaerzressSpellCast({ item, actor, token });
    });
}
