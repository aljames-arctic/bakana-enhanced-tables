/**
 * Wild Magic: Spectral Shield (OnUse)
 * Triggered by MidiQOL flags.midi-qol.onUseMacroName at "isTargeted".
 * If targeted by Magic Missile, removes this actor's token from the workflow targets.
 */

function isMagicMissile(candidateItem) {
    if (!candidateItem || candidateItem.type !== "spell") return false;
    const name = candidateItem.name?.toLowerCase().trim() ?? "";
    const identifier = candidateItem.system?.identifier?.toLowerCase().trim() ?? "";
    return name === "magic missile" || identifier === "magic-missile";
}

const activeWorkflow = args?.[0]?.workflow ?? MidiQOL?.Workflow?.getWorkflow?.(args?.[0]?.itemUuid) ?? null;
const activeItem = args?.[0]?.item ?? activeWorkflow?.item ?? null;

if (!activeWorkflow || !isMagicMissile(activeItem)) return;

const protectedTokenUuid = args?.[0]?.tokenUuid ?? token?.document?.uuid;
const protectedActor = actor ?? (args?.[0]?.actorUuid ? await foundry.utils.fromUuid(args[0].actorUuid) : null);

let blocked = false;
for (const targetToken of Array.from(activeWorkflow.targets ?? [])) {
    const matchesToken = Boolean(protectedTokenUuid && targetToken.document?.uuid === protectedTokenUuid);
    const matchesActor = Boolean(protectedActor && targetToken.actor?.id === protectedActor.id);

    if (matchesToken || matchesActor) {
        activeWorkflow.targets.delete(targetToken);
        activeWorkflow.hitTargets?.delete(targetToken);
        blocked = true;
    }
}

if (blocked) {
    await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: activeWorkflow.actor }),
        content: `<div style="font-size: 0.9em; opacity: 0.85;"><em>Wild Magic (Spectral Shield):</em> <b>${foundry.utils.escapeHTML(protectedActor?.name ?? token?.name ?? "Target")}</b> is immune to <em>Magic Missile</em>!</div>`
    });
}
