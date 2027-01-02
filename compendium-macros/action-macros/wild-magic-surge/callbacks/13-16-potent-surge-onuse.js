/**
 * Wild Magic: Potent Surge (OnUse)
 * Triggered by MidiQOL flags.midi-qol.onUseMacroName at "preCheckSaves".
 * Forces Disadvantage on all target saves for the next spell cast, then deletes the effect.
 */

const EFFECT_FLAG_KEY = "wildMagicDisadvSave";

const workflow = args?.[0]?.workflow ?? MidiQOL.Workflow.getWorkflow(args?.[0]?.itemUuid);
const item = args?.[0]?.item ?? workflow?.item;
const castingActor = actor ?? workflow?.actor;

if (!castingActor || !workflow || item?.type !== "spell") return;

const effect = castingActor.effects.find(
    (e) => !e.disabled && e.getFlag("world", EFFECT_FLAG_KEY)
);
if (!effect) return;

workflow.saveDetails = workflow.saveDetails ?? {};
workflow.saveDetails.disadvantage = true;

if (workflow.saveOptions) {
    workflow.saveOptions.disadvantage = true;
}

await effect.delete();
