/**
 * Wild Magic: Maximized Spell (OnUse)
 * Triggered by MidiQOL flags.midi-qol.onUseMacroName at "postDamageRoll".
 * Maximizes every damage die on the next spell cast, then deletes the effect.
 */

const EFFECT_FLAG_KEY = "wildMagicMaxDamage";

const activeWorkflow = args?.[0]?.workflow ?? MidiQOL?.Workflow?.getWorkflow?.(args?.[0]?.itemUuid) ?? null;
const activeItem = args?.[0]?.item ?? activeWorkflow?.item ?? null;
const castingActor = actor ?? activeWorkflow?.actor ?? null;

if (!castingActor || !activeWorkflow || activeItem?.type !== "spell") return;
if (!activeWorkflow.damageRolls?.length) return;

const effect = castingActor.effects.find(
    (e) => !e.disabled && e.getFlag("world", EFFECT_FLAG_KEY)
);
if (!effect) return;

for (const roll of activeWorkflow.damageRolls) {
    if (!roll) continue;
    if (roll._evaluated) {
        let newTotal = 0;
        for (const term of roll.terms) {
            if (term?.faces && Array.isArray(term.results)) {
                for (const dieResult of term.results) {
                    dieResult.result = term.faces;
                    dieResult.active = true;
                    dieResult.discarded = false;
                }
                newTotal += term.results.length * term.faces;
            } else if (Number.isFinite(term?.total)) {
                newTotal += term.total;
            }
        }
        roll._total = newTotal;
    } else {
        roll.options = roll.options ?? {};
        roll.options.maximize = true;
    }
}

const newTotal = activeWorkflow.damageRolls.reduce((sum, r) => sum + (r.total ?? 0), 0);
activeWorkflow.damageTotal = newTotal;

await effect.delete();

await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: castingActor }),
    content: `<div style="font-size: 0.9em; opacity: 0.85;"><em>Wild Magic (Maximized Spell):</em> <b>${foundry.utils.escapeHTML(activeItem.name)}</b> dealt maximum damage (<b>${newTotal}</b>).</div>`
});
