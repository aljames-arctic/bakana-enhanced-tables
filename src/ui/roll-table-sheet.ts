import { adapter } from '../adapter/index.js';
import { log, notify } from '../lib/logger.js';
import { format, localize } from '../lib/utils.js';
import { shouldShowViewModeIndicators } from '../settings.js';
import { getResultMacroUuid, setResultMacroUuid } from '../tables/macro-runner.js';
import {
    buildDefaultMacroName,
    createMacroForResult,
    listAvailableMacros,
    resolveMacroNameSync
} from '../tables/world-compendium.js';

/**
 * Opens a Macro document's editor sheet by UUID.
 */
async function openMacroEditorByUuid(macroUuid: string): Promise<boolean> {
    const doc = await adapter.fromUuid(macroUuid);
    if (!doc || !adapter.isDocumentOfType(doc, 'Macro')) {
        return false;
    }
    const macro = doc as unknown as Macro;
    macro.sheet?.render(true);
    return true;
}

/**
 * Builds the DOM content for the Macro Manager DialogV2 without using innerHTML.
 */
function buildMacroManagerDialogContent(params: {
    table: RollTable;
    result: TableResult;
    currentMacroUuid: string | null;
    currentMacroName: string | null;
    availableMacros: Array<{ uuid: string; name: string; source: string }>;
}): HTMLDivElement {
    const { table, result, currentMacroUuid, currentMacroName, availableMacros } = params;
    const root = document.createElement('div');
    const container = document.createElement('div');
    container.className = 'bet-macro-dialog-body';

    // Entry summary
    const metaDiv = document.createElement('div');
    metaDiv.className = 'bet-macro-dialog-meta';
    const entryStrong = document.createElement('strong');
    entryStrong.textContent = `${localize('BET.ui.dialog.entryLabel', 'Table Entry')}: `;
    metaDiv.appendChild(entryStrong);
    const entrySpan = document.createElement('span');
    entrySpan.textContent = `[${adapter.getTableResultRangeLabel(result)}] ${adapter.getTableResultLabel(result)}`;
    metaDiv.appendChild(entrySpan);

    const br = document.createElement('br');
    metaDiv.appendChild(br);

    const linkedStrong = document.createElement('strong');
    linkedStrong.textContent = `${localize('BET.ui.dialog.currentMacro', 'Currently Linked Macro')}: `;
    metaDiv.appendChild(linkedStrong);
    const linkedSpan = document.createElement('span');
    linkedSpan.textContent = currentMacroName
        ? currentMacroName
        : (currentMacroUuid
            ? `${currentMacroUuid} (Missing)`
            : localize('BET.ui.dialog.noneLinked', 'None'));
    metaDiv.appendChild(linkedSpan);
    container.appendChild(metaDiv);

    // Create new macro section
    const createSection = document.createElement('div');
    createSection.className = 'bet-macro-dialog-section';

    const createHeading = document.createElement('h4');
    createHeading.textContent = localize(
        'BET.ui.dialog.createSectionTitle',
        'Create New Macro in World Compendium'
    );
    createSection.appendChild(createHeading);

    const createGroup = document.createElement('div');
    createGroup.className = 'form-group';
    const nameLabel = document.createElement('label');
    nameLabel.setAttribute('for', 'bet-new-macro-name');
    nameLabel.textContent = localize('BET.ui.dialog.newMacroNameLabel', 'Macro Name');
    createGroup.appendChild(nameLabel);

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.id = 'bet-new-macro-name';
    nameInput.name = 'newMacroName';
    nameInput.value = buildDefaultMacroName(table, result);
    createGroup.appendChild(nameInput);
    createSection.appendChild(createGroup);
    container.appendChild(createSection);

    // Link existing macro section
    const linkSection = document.createElement('div');
    linkSection.className = 'bet-macro-dialog-section';

    const linkHeading = document.createElement('h4');
    linkHeading.textContent = localize('BET.ui.dialog.linkSectionTitle', 'Or Link an Existing Macro');
    linkSection.appendChild(linkHeading);

    const linkGroup = document.createElement('div');
    linkGroup.className = 'form-group';
    const selectLabel = document.createElement('label');
    selectLabel.setAttribute('for', 'bet-existing-macro-uuid');
    selectLabel.textContent = localize('BET.ui.dialog.selectMacroLabel', 'Existing Macro');
    linkGroup.appendChild(selectLabel);

    const selectEl = document.createElement('select');
    selectEl.id = 'bet-existing-macro-uuid';
    selectEl.name = 'existingMacroUuid';

    const placeholderOpt = document.createElement('option');
    placeholderOpt.value = '';
    placeholderOpt.textContent = localize('BET.ui.dialog.selectPlaceholder', '-- Select a Macro --');
    selectEl.appendChild(placeholderOpt);

    for (const option of availableMacros) {
        const optEl = document.createElement('option');
        optEl.value = option.uuid;
        optEl.textContent = `${option.name} (${option.source})`;
        if (currentMacroUuid && option.uuid === currentMacroUuid) {
            optEl.selected = true;
        }
        selectEl.appendChild(optEl);
    }

    linkGroup.appendChild(selectEl);
    linkSection.appendChild(linkGroup);

    if (currentMacroUuid) {
        const hint = document.createElement('p');
        hint.className = 'bet-macro-dialog-hint';
        hint.textContent = localize(
            'BET.ui.dialog.unlinkHint',
            'Unlinking removes the association from this table entry without deleting the macro from the compendium.'
        );
        linkSection.appendChild(hint);
    }

    container.appendChild(linkSection);
    root.appendChild(container);
    return root;
}

/**
 * Opens the interactive DialogV2 allowing GMs to create a new world-compendium macro,
 * link an existing macro, open the linked macro editor, or unlink the macro from a TableResult.
 */
export async function openMacroManagerDialog(table: RollTable, result: TableResult): Promise<void> {
    if (!game.user?.isGM) {
        notify.warn(
            localize('BET.notifications.gmOnlyAction', 'Only a GM can create or modify RollTable macros.')
        );
        return;
    }

    const currentMacroUuid = getResultMacroUuid(result);
    let currentMacroName: string | null = null;
    if (currentMacroUuid) {
        const resolved = await adapter.fromUuid(currentMacroUuid);
        if (resolved && adapter.isDocumentOfType(resolved, 'Macro')) {
            currentMacroName = (resolved as unknown as Macro).name;
        }
    }

    const availableMacros = await listAvailableMacros();
    const content = buildMacroManagerDialogContent({
        table,
        result,
        currentMacroUuid,
        currentMacroName,
        availableMacros
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const buttons: any[] = [
        {
            action: 'create',
            label: localize('BET.ui.dialog.createButton', 'Create & Edit Macro'),
            icon: 'fa-solid fa-plus',
            default: !currentMacroUuid,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            callback: async (_event: Event, button: any) => {
                const inputVal = button?.form?.elements?.newMacroName?.value ?? '';
                const created = await createMacroForResult(table, result, String(inputVal));
                if (created) {
                    created.sheet?.render(true);
                }
            }
        },
        {
            action: 'link',
            label: localize('BET.ui.dialog.linkButton', 'Link Selected'),
            icon: 'fa-solid fa-link',
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            callback: async (_event: Event, button: any) => {
                const selectedUuid = String(button?.form?.elements?.existingMacroUuid?.value ?? '').trim();
                if (!selectedUuid) return;
                await setResultMacroUuid(result, selectedUuid);
                const chosen = availableMacros.find((m) => m.uuid === selectedUuid);
                notify.info(
                    format(
                        'BET.notifications.macroLinked',
                        { name: chosen?.name ?? selectedUuid },
                        `Linked macro "${chosen?.name ?? selectedUuid}" to table entry.`
                    )
                );
            }
        }
    ];

    if (currentMacroUuid) {
        buttons.push({
            action: 'unlink',
            label: localize('BET.ui.dialog.unlinkButton', 'Unlink Macro'),
            icon: 'fa-solid fa-link-slash',
            callback: async () => {
                await setResultMacroUuid(result, null);
                notify.info(
                    localize(
                        'BET.notifications.macroUnlinked',
                        'Unlinked macro from table entry (macro kept in compendium).'
                    )
                );
            }
        });
    }

    buttons.push({
        action: 'cancel',
        label: localize('BET.ui.dialog.cancelButton', 'Cancel'),
        icon: 'fa-solid fa-xmark'
    });

    await adapter.DialogV2.wait({
        window: {
            title: localize('BET.ui.dialog.title', 'Configure Entry Macro'),
            icon: 'fa-solid fa-code'
        },
        position: { width: 460 },
        content,
        buttons,
        rejectClose: false
    });
}

/**
 * Handles the RollTableSheet render hook to inject macro action buttons on every result row
 * (in Edit mode) and subtle linked-macro indicators (in View mode).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function onRenderRollTableSheet(app: any, element: HTMLElement): void {
    const table = app?.document as RollTable | undefined;
    if (!table || !element?.querySelectorAll) return;

    const isEditMode = adapter.isRollTableSheetEditMode(app, element);
    const isGM = Boolean(game.user?.isGM);
    const rows = adapter.getRollTableSheetResultRows(element);

    for (const row of rows) {
        const resultId = row.dataset.resultId ?? row.getAttribute('data-result-id');
        if (!resultId) continue;

        const result = table.results?.get(resultId) as TableResult | undefined;
        if (!result) continue;

        const macroUuid = getResultMacroUuid(result);
        const macroStatus = macroUuid ? resolveMacroNameSync(macroUuid) : { exists: false, name: '' };

        // Clean any previously injected controls on re-render of partial parts
        row.querySelector('.bet-macro-btn')?.remove();
        row.querySelector('.bet-macro-view-indicator')?.remove();

        if (isEditMode && isGM) {
            const controlsContainer = adapter.getRollTableRowControlsContainer(row);
            if (!controlsContainer) continue;

            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'icon fa-solid fa-code bet-macro-btn';
            button.setAttribute('data-bet-result-id', resultId);

            if (macroUuid) {
                if (macroStatus.exists) {
                    button.classList.add('bet-macro-linked');
                    button.setAttribute(
                        'data-tooltip',
                        format(
                            'BET.ui.editMacro',
                            { name: macroStatus.name },
                            `Edit Linked Macro: ${macroStatus.name} (Right-click to manage)`
                        )
                    );
                } else {
                    button.classList.add('bet-macro-missing');
                    button.setAttribute(
                        'data-tooltip',
                        localize(
                            'BET.ui.missingMacro',
                            'Linked Macro Missing (Click to repair or unlink)'
                        )
                    );
                }
            } else {
                button.setAttribute(
                    'data-tooltip',
                    localize('BET.ui.addMacro', 'Add or Link Macro')
                );
            }

            button.addEventListener('click', async (event: MouseEvent) => {
                event.preventDefault();
                event.stopPropagation();

                const latestUuid = getResultMacroUuid(result);
                if (latestUuid) {
                    const opened = await openMacroEditorByUuid(latestUuid);
                    if (!opened) {
                        await openMacroManagerDialog(table, result);
                    }
                } else {
                    await openMacroManagerDialog(table, result);
                }
            });

            button.addEventListener('contextmenu', async (event: MouseEvent) => {
                event.preventDefault();
                event.stopPropagation();
                await openMacroManagerDialog(table, result);
            });

            controlsContainer.classList.add('bet-controls-row');
            const controlsCell = controlsContainer.closest?.('td');
            if (controlsCell) {
                controlsCell.classList.add('bet-controls-cell');
            }
            controlsContainer.prepend(button);
        } else if (macroUuid && shouldShowViewModeIndicators()) {
            const labelContainer = adapter.getRollTableRowLabelContainer(row);
            if (!labelContainer) continue;

            const badge = document.createElement('span');
            badge.className = 'bet-macro-view-indicator';
            const icon = document.createElement('i');
            icon.className = 'fa-solid fa-code';
            badge.appendChild(icon);

            const labelText = document.createElement('span');
            labelText.textContent = macroStatus.exists ? macroStatus.name : 'Macro';
            badge.appendChild(labelText);

            badge.setAttribute(
                'data-tooltip',
                format(
                    'BET.ui.macroBadge',
                    { name: macroStatus.exists ? macroStatus.name : macroUuid },
                    `Macro: ${macroStatus.exists ? macroStatus.name : macroUuid}`
                )
            );

            if (isGM) {
                badge.style.cursor = 'pointer';
                badge.addEventListener('click', async (event: MouseEvent) => {
                    event.preventDefault();
                    event.stopPropagation();
                    const opened = await openMacroEditorByUuid(macroUuid);
                    if (!opened) {
                        await openMacroManagerDialog(table, result);
                    }
                });
            }

            labelContainer.appendChild(badge);
        }
    }
}

/**
 * Handles the TableResultConfig render hook to show linked macro controls inside
 * the single-entry configuration popup as well.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function onRenderTableResultConfig(app: any, element: HTMLElement): void {
    if (!game.user?.isGM) return;

    const result = app?.document as TableResult | undefined;
    const table = result?.parent as RollTable | null | undefined;
    if (!result || !table || !element?.querySelector) return;

    element.querySelector('.bet-result-config-group')?.remove();

    const targetHost = element.querySelector<HTMLElement>('.window-content form, form, .standard-form') ?? element;
    const macroUuid = getResultMacroUuid(result);
    const macroStatus = macroUuid ? resolveMacroNameSync(macroUuid) : { exists: false, name: '' };

    const formGroup = document.createElement('div');
    formGroup.className = 'form-group bet-result-config-group';

    const label = document.createElement('label');
    label.textContent = localize('BET.ui.resultConfig.label', 'Entry Macro');
    formGroup.appendChild(label);

    const fields = document.createElement('div');
    fields.className = 'form-fields bet-result-config-controls';

    const nameDisplay = document.createElement('span');
    nameDisplay.className = 'bet-result-config-name';
    nameDisplay.textContent = macroUuid
        ? (macroStatus.exists ? macroStatus.name : `${macroUuid} (Missing)`)
        : localize('BET.ui.dialog.noneLinked', 'None');
    if (macroUuid && macroStatus.exists) {
        nameDisplay.classList.add('bet-result-config-name-clickable');
        nameDisplay.setAttribute(
            'data-tooltip',
            format(
                'BET.ui.editMacro',
                { name: macroStatus.name },
                `Edit Linked Macro: ${macroStatus.name}`
            )
        );
        nameDisplay.addEventListener('click', async (event: MouseEvent) => {
            event.preventDefault();
            await openMacroEditorByUuid(macroUuid);
        });
    }
    fields.appendChild(nameDisplay);

    if (macroUuid) {
        const unlinkBtn = document.createElement('button');
        unlinkBtn.type = 'button';
        unlinkBtn.className = 'bet-result-config-btn';
        unlinkBtn.textContent = localize('BET.ui.resultConfig.unlink', 'Unlink');
        unlinkBtn.addEventListener('click', async (event: MouseEvent) => {
            event.preventDefault();
            await setResultMacroUuid(result, null);
            notify.info(
                localize(
                    'BET.notifications.macroUnlinked',
                    'Unlinked macro from table entry (macro kept in compendium).'
                )
            );
            app.render?.(false);
        });
        fields.appendChild(unlinkBtn);
    }

    formGroup.appendChild(fields);

    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = localize(
        'BET.ui.resultConfig.hint',
        'Optional macro executed as GM whenever this table entry is rolled. Unlinking leaves the macro in the compendium.'
    );
    formGroup.appendChild(hint);

    const footer = targetHost.querySelector('footer');
    if (footer) {
        targetHost.insertBefore(formGroup, footer);
    } else {
        targetHost.appendChild(formGroup);
    }
}

/**
 * Registers UI hooks for RollTableSheet and TableResultConfig (Foundry v13 & v14 ApplicationV2).
 */
export function registerRollTableSheetHooks(): void {
    Hooks.on('renderRollTableSheet', (app, element) => {
        onRenderRollTableSheet(app, element);
    });

    Hooks.on('renderTableResultConfig', (app, element) => {
        onRenderTableResultConfig(app, element);
    });

    log.info('Registered RollTableSheet and TableResultConfig UI hooks.');
}
