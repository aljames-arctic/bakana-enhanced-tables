/**
 * Wild Magic Surge [25-28] — Astral Jaunt
 * Hides the caster token and applies a DAE ActiveEffect (specialDuration: turnEnd)
 * that automatically restores the token's saved position and visibility on expiration.
 */

const RETURN_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb07Astral";
const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

const savedPos = token?.document
    ? {
        x: token.document.x,
        y: token.document.y,
        hidden: token.document.hidden
    }
    : null;

if (casterActor) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Astral Jaunt",
            img: "icons/magic/symbols/star-rising-purple.webp",
            description: "<p>Transported to the Astral Plane until the end of your next turn, then return to your previous space (or nearest unoccupied space).</p>",
            duration: {
                rounds: 1,
                turns: 1,
                seconds: 6,
                startRound: game.combat?.round,
                startTurn: game.combat?.turn,
                startTime: game.time.worldTime
            },
            changes: token?.document
                ? [
                    {
                        key: "macro.execute",
                        mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
                        value: RETURN_MACRO_UUID
                    }
                ]
                : [],
            flags: {
                world: token?.document
                    ? {
                        tokenUuid: token.document.uuid,
                        savedPos
                    }
                    : {},
                dae: {
                    stackable: "noneName",
                    specialDuration: ["turnEnd"],
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "25-28" }
            }
        }
    ]);
}

if (token?.document) {
    await token.document.update({ hidden: true });
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [25-28]:</strong> ${casterName} vanishes to the <strong>Astral Plane</strong> until the end of their next turn (token hidden; auto-restores when effect ends).</p>`
});
