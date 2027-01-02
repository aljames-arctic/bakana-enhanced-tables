/**
 * Wild Magic: Potted Plant Break (OnUse)
 * Triggered by MidiQOL flags.midi-qol.onUseMacroName at "isDamaged".
 * Deletes "Wild Magic: Potted Plant" immediately if HP drops to 0.
 */

const lastArg = args?.[args.length - 1];
const targetActor = actor ?? (lastArg?.actorUuid ? await foundry.utils.fromUuid(lastArg.actorUuid) : null);
const hp = foundry.utils.getProperty(targetActor, "system.attributes.hp.value") ?? 1;
if (hp <= 0) {
    const eff = targetActor?.effects?.find((e) => e.name === "Wild Magic: Potted Plant");
    if (eff) await eff.delete();
}
