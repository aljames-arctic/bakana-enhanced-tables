/**
 * Wild Magic Surge [81-84] — Blinding Radiance
 * Applies a 1-minute (10-round) DAE ActiveEffect wired to the Blinding Radiance DAE callback,
 * which sets 30 ft bright light + registers a turn-end Blinding aura on "on", and restores
 * the token's original light settings and removes the hook cleanly on "off".
 */

const RADIANCE_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb21Light0";
const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

const originalLight = token?.document?.light?.toObject
    ? token.document.light.toObject()
    : (token?.document?.light ? foundry.utils.deepClone(token.document.light) : null);

const isDaeActive = Boolean(game.modules.get("dae")?.active);

if (casterActor) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Blinding Radiance",
            img: "icons/magic/symbols/star-rising-purple.webp",
            description: "<p>You radiate Bright Light in a 30-foot radius for 1 minute. Any creature ending its turn within 5 feet of you is Blinded until the end of its next turn.</p>",
            duration: {
                rounds: 10,
                seconds: 60,
                startRound: game.combat?.round,
                startTurn: game.combat?.turn,
                startTime: game.time.worldTime
            },
            changes: [
                {
                    key: "macro.execute",
                    mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
                    value: RADIANCE_MACRO_UUID
                }
            ],
            flags: {
                world: {
                    wildMagicBrightLight: true,
                    originalLight,
                    tokenId: token?.document?.id ?? null,
                    sceneId: canvas?.scene?.id ?? null
                },
                dae: {
                    stackable: "noneName",
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "81-84" }
            }
        }
    ]);
}

// Fallback lighting update if DAE is not installed to trigger macro.execute("on")
if (!isDaeActive && token?.document) {
    const currentDim = token.document.light?.dim ?? 0;
    await token.document.update({
        light: {
            bright: 30,
            dim: Math.max(currentDim, 30),
            color: "#fff5cc",
            alpha: 0.45,
            animation: { type: "pulse", speed: 3, intensity: 3 }
        }
    });
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [81-84]:</strong> ${casterName} radiates <strong>30-foot Bright Light</strong> for 1 minute. Creatures ending their turn within 5 feet are <strong>Blinded</strong> until the end of their next turn.</p>`
});
