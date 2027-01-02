/**
 * Wild Magic: Potted Plant Revert (DAE / MidiQOL OnUse)
 * Handles the full Potted Plant transformation lifecycle:
 *   - DAE macro.execute "on": registers a scoped updateActor listener to catch 0-HP pot breaks
 *     (works with MidiQOL, native dnd5e Apply Damage, or manual GM HP updates).
 *   - DAE macro.execute "off": reverts the transformed token/actor via Actor5e#revertOriginalForm,
 *     preserving the exact HP & Temp HP the actor had as a potted plant right before reverting.
 *   - MidiQOL OnUse "isDamaged": immediately reverts the form if HP drops to 0.
 */

const EFFECT_NAME = "Wild Magic: Potted Plant";
const EFFECT_FLAG_KEY = "wildMagicPottedPlant";

const mode = args?.[0];
const lastArg = args?.[args.length - 1];

window._wildMagicPottedPlantHooks ??= new Map();
window._wildMagicPottedPlantReverting ??= new Set();
const plantHooks = window._wildMagicPottedPlantHooks;
const revertingActors = window._wildMagicPottedPlantReverting;

const isActivePlantEffect = (effect) =>
    !effect.disabled &&
    !effect.duration?.expired &&
    Boolean(effect.getFlag("world", EFFECT_FLAG_KEY) || effect.name === EFFECT_NAME);

function cleanupHooksIfIdle() {
    const anyWorldActorActive = game.actors.some((a) => a.effects.some(isActivePlantEffect));
    const anyCanvasTokenActive = Boolean(
        canvas?.tokens?.placeables?.some((t) => t.actor?.effects?.some(isActivePlantEffect))
    );
    if (!anyWorldActorActive && !anyCanvasTokenActive) {
        const updateId = plantHooks.get("updateActor");
        if (updateId !== undefined) Hooks.off("updateActor", updateId);
        plantHooks.clear();
    }
}

async function revertPottedPlant(plantActor, reason) {
    if (!plantActor) return;
    const key = plantActor.uuid ?? plantActor.id;
    if (!key || revertingActors.has(key)) return;

    revertingActors.add(key);
    try {
        // Snapshot the exact HP and Temp HP right before reverting
        const plantHpValue = foundry.utils.getProperty(plantActor, "system.attributes.hp.value");
        const plantHpTemp = foundry.utils.getProperty(plantActor, "system.attributes.hp.temp");

        if (plantActor.isPolymorphed && plantActor.revertOriginalForm) {
            const reverted = await plantActor.revertOriginalForm({ renderSheet: false });
            const revertedActor = reverted?.actor ?? reverted ?? null;

            // Guarantee the reverted actor retains the exact HP & Temp HP it had as a potted plant
            if (revertedActor?.system?.attributes?.hp && Number.isFinite(plantHpValue)) {
                const maxHp = revertedActor.system.attributes.hp.max;
                const preservedHp = Number.isFinite(maxHp)
                    ? Math.clamp(plantHpValue, 0, maxHp)
                    : Math.max(0, plantHpValue);
                const hpUpdate = {};
                if (revertedActor.system.attributes.hp.value !== preservedHp) {
                    hpUpdate["system.attributes.hp.value"] = preservedHp;
                }
                if (Number.isFinite(plantHpTemp) && revertedActor.system.attributes.hp.temp !== plantHpTemp) {
                    hpUpdate["system.attributes.hp.temp"] = Math.max(0, plantHpTemp);
                }
                if (Object.keys(hpUpdate).length > 0) {
                    await revertedActor.update(hpUpdate, { dnd5e: { concentrationCheck: false } });
                }
            }

            // Ensure no stray Potted Plant ActiveEffect lingers on the reverted actor
            const leftover = revertedActor?.effects?.find((e) => e.name === EFFECT_NAME);
            if (leftover) {
                await leftover.delete();
            }

            const displayName = foundry.utils.escapeHTML(revertedActor?.name ?? plantActor.name);
            const message = reason === "broken"
                ? `<em>Wild Magic (Potted Plant):</em> <b>${displayName}</b>'s pot shatters at 0 HP and their original form reverts (HP preserved at <b>${plantHpValue ?? 0}</b>).`
                : `<em>Wild Magic (Potted Plant):</em> <b>${displayName}</b> reverts to their original form (HP preserved at <b>${plantHpValue ?? 0}</b>).`;

            await ChatMessage.create({
                speaker: ChatMessage.getSpeaker({ actor: revertedActor ?? plantActor }),
                content: `<div style="font-size: 0.9em; opacity: 0.85;">${message}</div>`
            });
        } else {
            const eff = plantActor.effects?.find((e) => e.name === EFFECT_NAME);
            if (eff && reason === "broken") {
                await eff.delete();
            }
        }
    } finally {
        setTimeout(() => {
            revertingActors.delete(key);
            cleanupHooksIfIdle();
        }, 250);
    }
}

if (mode === "on") {
    const existingHookId = plantHooks.get("updateActor");
    if (existingHookId !== undefined) {
        Hooks.off("updateActor", existingHookId);
    }

    const updateHookId = Hooks.on("updateActor", async (updatedActor, changed) => {
        if (!game.user.isActiveGM) return;
        const hpChanged = foundry.utils.hasProperty(changed, "system.attributes.hp.value");
        if (!hpChanged) return;
        if (!updatedActor?.effects?.some(isActivePlantEffect)) return;

        const currentHp = foundry.utils.getProperty(updatedActor, "system.attributes.hp.value") ?? 1;
        if (currentHp <= 0) {
            await revertPottedPlant(updatedActor, "broken");
        }
    });
    plantHooks.set("updateActor", updateHookId);
} else if (mode === "off") {
    const resolvedActor = actor ?? (lastArg?.actorUuid ? await foundry.utils.fromUuid(lastArg.actorUuid) : null);
    if (resolvedActor) {
        await revertPottedPlant(resolvedActor, "expired");
    } else {
        cleanupHooksIfIdle();
    }
} else {
    // MidiQOL OnUse "isDamaged" fallback path
    const resolvedActor = actor ?? (lastArg?.actorUuid ? await foundry.utils.fromUuid(lastArg.actorUuid) : null);
    const currentHp = foundry.utils.getProperty(resolvedActor, "system.attributes.hp.value") ?? 1;
    if (resolvedActor && currentHp <= 0) {
        await revertPottedPlant(resolvedActor, "broken");
    }
}
