/**
 * Wild Magic Surge [97-100] — Arcane Windfall
 * Rolls 1d6 for a beneficial boon:
 *   1: Caster regains 2d10 HP
 *   2: Chosen ally within 300 ft regains 2d10 HP
 *   3: Caster regains lowest-level expended spell slot
 *   4: Chosen ally within 300 ft regains lowest-level expended spell slot
 *   5: Caster regains all expended Sorcery Points
 *   6: All 8 effects from [17-20] apply simultaneously
 */

const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");
const chatSpeaker = speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document });

const findAllyTarget = () => {
    const first = (bet?.targets ?? []).find((t) => t?.actor && (!token || t.id !== token.id)) ?? null;
    if (!first) return null;
    if (token?.center && first.center && canvas?.grid?.measurePath) {
        const dist = canvas.grid.measurePath([token.center, first.center])?.distance ?? 0;
        if (dist > 300) return null;
    }
    return first;
};

const healActor = async (targetActor, amount) => {
    const hp = targetActor?.system?.attributes?.hp;
    if (!hp) return 0;
    const current = hp.value ?? 0;
    const max = hp.max ?? current;
    const next = Math.min(max, current + amount);
    const gained = Math.max(0, next - current);
    if (gained > 0) {
        await targetActor.update({ "system.attributes.hp.value": next });
    }
    return gained;
};

const restoreLowestSpellSlot = async (targetActor) => {
    const spells = targetActor?.system?.spells;
    if (!spells) return null;
    for (let lvl = 1; lvl <= 9; lvl++) {
        const slot = spells[`spell${lvl}`];
        if (slot && slot.max > 0 && slot.value < slot.max) {
            await targetActor.update({ [`system.spells.spell${lvl}.value`]: slot.value + 1 });
            return lvl;
        }
    }
    return null;
};

const boonRoll = await new Roll("1d6").evaluate();

switch (boonRoll.total) {
    case 1: {
        const healRoll = await new Roll("2d10").evaluate();
        const gained = casterActor ? await healActor(casterActor, healRoll.total) : 0;
        await healRoll.toMessage({
            speaker: chatSpeaker,
            flavor: `<strong>Wild Magic Surge [97-100 (1)]:</strong> ${casterName} regains <strong>${healRoll.total} HP</strong>${casterActor ? ` (restored ${gained} HP)` : ""}.`
        });
        break;
    }
    case 2: {
        const healRoll = await new Roll("2d10").evaluate();
        const ally = findAllyTarget();
        if (ally?.actor) {
            const gained = await healActor(ally.actor, healRoll.total);
            await healRoll.toMessage({
                speaker: chatSpeaker,
                flavor: `<strong>Wild Magic Surge [97-100 (2)]:</strong> Ally <strong>${foundry.utils.escapeHTML(ally.name)}</strong> regains <strong>${healRoll.total} HP</strong> (restored ${gained} HP).`
            });
        } else {
            await healRoll.toMessage({
                speaker: chatSpeaker,
                flavor: `<strong>Wild Magic Surge [97-100 (2)]:</strong> One ally of ${casterName}'s choice within 300 feet regains <strong>${healRoll.total} HP</strong>.`
            });
        }
        break;
    }
    case 3: {
        const restoredLvl = casterActor ? await restoreLowestSpellSlot(casterActor) : null;
        const detail = restoredLvl
            ? `${casterName} regains an expended <strong>Level ${restoredLvl}</strong> spell slot.`
            : `${casterName} regains their lowest-level expended spell slot (none currently expended).`;
        await boonRoll.toMessage({
            speaker: chatSpeaker,
            flavor: `<strong>Wild Magic Surge [97-100 (3)]:</strong> ${detail}`
        });
        break;
    }
    case 4: {
        const ally = findAllyTarget();
        let detail = `One ally of ${casterName}'s choice within 300 feet regains their lowest-level expended spell slot.`;
        if (ally?.actor) {
            const restoredLvl = await restoreLowestSpellSlot(ally.actor);
            const allyName = foundry.utils.escapeHTML(ally.name);
            detail = restoredLvl
                ? `Ally <strong>${allyName}</strong> regains an expended <strong>Level ${restoredLvl}</strong> spell slot.`
                : `Ally <strong>${allyName}</strong> has no expended spell slots to restore.`;
        }
        await boonRoll.toMessage({
            speaker: chatSpeaker,
            flavor: `<strong>Wild Magic Surge [97-100 (4)]:</strong> ${detail}`
        });
        break;
    }
    case 5: {
        let restored = false;
        if (casterActor?.items) {
            const fontItem = casterActor.items.find((item) => {
                const ident = String(item.identifier ?? "").toLowerCase();
                const name = String(item.name ?? "").toLowerCase();
                return ident === "font-of-magic" || name.includes("sorcery point") || name.includes("font of magic");
            });
            if (fontItem?.system?.uses && fontItem.system.uses.spent > 0) {
                await fontItem.update({ "system.uses.spent": 0 });
                restored = true;
            }
        }
        await boonRoll.toMessage({
            speaker: chatSpeaker,
            flavor: `<strong>Wild Magic Surge [97-100 (5)]:</strong> ${casterName} regains all expended <strong>Sorcery Points</strong>${restored ? " (automatically restored)" : ""}.`
        });
        break;
    }
    case 6: {
        await boonRoll.toMessage({
            speaker: chatSpeaker,
            flavor: `<strong>Wild Magic Surge [97-100 (6)]:</strong> All eight whimsical effects from row <strong>17-20</strong> hit ${casterName} simultaneously!`
        });
        const quirkMacro = await foundry.utils.fromUuid(
            "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWms05Quirk000"
        );
        if (quirkMacro?.execute) {
            await quirkMacro.execute({
                token,
                actor: casterActor,
                speaker: chatSpeaker,
                bet: {
                    ...(bet ?? {}),
                    args: {
                        ...(bet?.args ?? {}),
                        applyAll: true
                    }
                }
            });
        }
        break;
    }
    default:
        break;
}
