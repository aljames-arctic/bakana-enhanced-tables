/**
 * Wild Magic: Vanishing Mist Break (OnUse)
 * Triggered by MidiQOL flags.midi-qol.onUseMacroName when an invisible creature
 * makes an attack roll (preAttackRoll), deals damage (postDamageRoll), or casts a spell (preItemRoll).
 */

const firstArg = args?.[0];
const lastArg = args?.[args.length - 1];
const activeItem = firstArg?.item ?? firstArg?.workflow?.item ?? null;
if (firstArg?.macroPass === "preItemRoll" && activeItem?.type !== "spell") return;

const targetActor = actor ?? (lastArg?.actorUuid ? await foundry.utils.fromUuid(lastArg.actorUuid) : null);
const eff = targetActor?.effects?.find((e) => e.name === "Wild Magic: Vanishing Mist");
if (eff) await eff.delete();
