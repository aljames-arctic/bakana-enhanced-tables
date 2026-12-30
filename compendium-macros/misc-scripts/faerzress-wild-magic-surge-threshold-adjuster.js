/**
 * [Faerzress] Wild Magic Surge - Threshold Adjuster (Foundry v13 / v14 DialogV2)
 *
 * Companion World Script:
 *   "[Faerzress] Wild Magic Surge (World Script)"
 *
 * Drop this on your GM hotbar to quickly update the active scene's
 * `world.faerzressThreshold` flag mid-fight (0 = Off, 1 = 5% RAW, 20 = Always).
 */

const scene = canvas.scene;
if (!scene) {
    ui.notifications.warn("No active scene found!");
    return;
}

const current = scene.getFlag("world", "faerzressThreshold") ?? 1;

const setThreshold = async (value) => {
    const parsed = Number(value);
    const num = Math.clamp(Number.isFinite(parsed) ? Math.floor(parsed) : 0, 0, 20);
    await scene.setFlag("world", "faerzressThreshold", num);
    const label = num === 0 ? "Disabled" : `1–${num} on a d20 (${num * 5}%)`;
    ui.notifications.info(`Faerzress Threshold on "${scene.name}": ${label}`);
};

const content = document.createElement("div");

const groupEl = document.createElement("div");
groupEl.className = "form-group";

const labelEl = document.createElement("label");
labelEl.setAttribute("for", "bet-faerzress-threshold");
labelEl.textContent = "Current Threshold (0 = Off, 20 = Always)";
groupEl.appendChild(labelEl);

const fieldsEl = document.createElement("div");
fieldsEl.className = "form-fields";

const inputEl = document.createElement("input");
inputEl.id = "bet-faerzress-threshold";
inputEl.type = "number";
inputEl.name = "threshold";
inputEl.value = String(current);
inputEl.min = "0";
inputEl.max = "20";
inputEl.step = "1";
inputEl.autofocus = true;
fieldsEl.appendChild(inputEl);
groupEl.appendChild(fieldsEl);

const notesEl = document.createElement("p");
notesEl.className = "notes";
notesEl.textContent = "Triggers a Wild Magic Surge when a caster rolls at or below this number on a d20.";
groupEl.appendChild(notesEl);

content.appendChild(groupEl);

await foundry.applications.api.DialogV2.wait({
    window: { title: "Adjust Faerzress Threshold" },
    content,
    buttons: [
        {
            action: "off",
            label: "Off (0)",
            callback: () => setThreshold(0)
        },
        {
            action: "raw",
            label: "RAW (1)",
            callback: () => setThreshold(1)
        },
        {
            action: "spire2",
            label: "2 Spires (2)",
            callback: () => setThreshold(2)
        },
        {
            action: "spire3",
            label: "3 Spires (4)",
            callback: () => setThreshold(4)
        },
        {
            action: "apply",
            label: "Set Custom",
            default: true,
            callback: (_event, button) => setThreshold(button.form.elements.threshold.value)
        }
    ],
    rejectClose: false
});
