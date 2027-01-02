/**
 * Wild Magic: Vanishing Mist Break (OnUse)
 * Triggered by MidiQOL flags.midi-qol.onUseMacroName when an invisible creature
 * makes an attack roll, deals damage, or casts a spell.
 */

const lastArg = args?.[args.length - 1];
const targetActor = actor ?? (lastArg?.actorUuid ? await foundry.utils.fromUuid(lastArg.actorUuid) : null);
const eff = targetActor?.effects?.find((e) => e.name === "Wild Magic: Vanishing Mist");
if (eff) await eff.delete();
