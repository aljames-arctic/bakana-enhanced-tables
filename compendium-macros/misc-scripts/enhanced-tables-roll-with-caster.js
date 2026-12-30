/**
 * [Enhanced Tables] Roll Table With Selected Caster (Foundry v13 / v14 DialogV2)
 *
 * Prompts for a world RollTable and draws from it via Bakana's Enhanced Tables,
 * explicitly passing the currently controlled token as `caster` (and current targets as `targets`)
 * to any macro attached to the rolled entry.
 */

const bet = game.modules.get("bakana-enhanced-tables")?.api;
if (!bet) {
    ui.notifications.error("Bakana's Enhanced Tables module is not active.");
    return;
}

const tables = [...game.tables.contents].sort((a, b) => a.name.localeCompare(b.name));
if (tables.length === 0) {
    ui.notifications.warn("No RollTables exist in this world.");
    return;
}

const controlledToken = canvas.tokens.controlled[0] ?? null;
const caster = controlledToken ?? game.user.character ?? null;

const content = document.createElement("div");

const casterNote = document.createElement("p");
casterNote.textContent = caster
    ? `Caster: ${caster.name}`
    : "Caster: None selected (macro will receive null caster)";
content.appendChild(casterNote);

const group = document.createElement("div");
group.className = "form-group";

const labelEl = document.createElement("label");
labelEl.setAttribute("for", "bet-roll-table-select");
labelEl.textContent = "Rollable Table";
group.appendChild(labelEl);

const selectEl = document.createElement("select");
selectEl.id = "bet-roll-table-select";
selectEl.name = "tableId";

for (const table of tables) {
    const opt = document.createElement("option");
    opt.value = table.id;
    opt.textContent = table.name;
    selectEl.appendChild(opt);
}

group.appendChild(selectEl);
content.appendChild(group);

await foundry.applications.api.DialogV2.wait({
    window: { title: "Roll Enhanced Table" },
    content,
    buttons: [
        {
            action: "roll",
            label: "Roll Table",
            icon: "fa-solid fa-dice-d20",
            default: true,
            callback: async (_event, button) => {
                const tableId = button.form.elements.tableId.value;
                const chosenTable = game.tables.get(tableId);
                if (!chosenTable) return;

                await bet.rollTable(chosenTable, {
                    caster,
                    token: controlledToken,
                    actor: controlledToken?.actor ?? game.user.character ?? null,
                    targets: Array.from(game.user.targets),
                    drawOptions: { displayChat: true }
                });
            }
        },
        {
            action: "cancel",
            label: "Cancel",
            icon: "fa-solid fa-xmark"
        }
    ],
    rejectClose: false
});
