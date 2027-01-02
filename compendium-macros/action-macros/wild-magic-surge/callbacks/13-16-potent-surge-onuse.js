/**
 * Wild Magic: Potent Surge (OnUse)
 * Triggered by MidiQOL flags.midi-qol.onUseMacroName at "preCheckSaves".
 * Forces Disadvantage on all target saves for the next spell cast, then deletes the effect.
 */

const EFFECT_FLAG_KEY = "wildMagicDisadvSave";

const activeWorkflow = args?.[0]?.workflow ?? MidiQOL?.Workflow?.getWorkflow?.(args?.[0]?.itemUuid) ?? null;
const activeItem = args?.[0]?.item ?? activeWorkflow?.item ?? null;
const castingActor = actor ?? activeWorkflow?.actor ?? null;

if (!castingActor || !activeWorkflow || activeItem?.type !== "spell") return;

const effect = castingActor.effects.find(
    (e) => !e.disabled && e.getFlag("world", EFFECT_FLAG_KEY)
);
if (!effect) return;

activeWorkflow.saveDetails = activeWorkflow.saveDetails ?? {};
activeWorkflow.saveDetails.disadvantage = true;

if (activeWorkflow.saveOptions) {
    activeWorkflow.saveOptions.disadvantage = true;
}

await effect.delete();
