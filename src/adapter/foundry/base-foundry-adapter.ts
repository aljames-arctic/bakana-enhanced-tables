import { log } from '../../lib/logger.js';
import { stripHtmlToText } from '../../lib/utils.js';

export interface WorldCompendiumCreateOptions {
    name: string;
    label: string;
    type: CompendiumCollection.DocumentName;
    ownership?: Record<string, string>;
}

/**
 * Base abstract platform adapter for Foundry VTT.
 * Version-specific implementations live in FoundryV13Adapter and FoundryV14Adapter.
 */
export class BaseFoundryAdapter {
    get generation(): number {
        const major = parseInt(String(game.release?.generation ?? game.version ?? '13').split('.')[0], 10);
        return Number.isNaN(major) ? 13 : major;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    get DialogV2(): any {
        return foundry.applications.api.DialogV2;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    get CompendiumCollectionClass(): any {
        return foundry.documents.collections.CompendiumCollection;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    get FilePickerClass(): any {
        return foundry.applications.apps.FilePicker.implementation;
    }

    async fromUuid(uuid: string): Promise<foundry.abstract.Document.Any | null> {
        if (!uuid) return null;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const doc = await (foundry.utils as any).fromUuid(uuid);
        return (doc as foundry.abstract.Document.Any | null) ?? null;
    }

    fromUuidSync(uuid: string): foundry.abstract.Document.Any | null {
        if (!uuid) return null;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const doc = (foundry.utils as any).fromUuidSync(uuid);
        return (doc as foundry.abstract.Document.Any | null) ?? null;
    }

    /**
     * Extracts canonical Foundry documentName from a placeable or document.
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    getDocumentName(target: any): string {
        if (!target) return '';
        if (target.document?.documentName) {
            return String(target.document.documentName);
        }
        if (target.documentName) {
            return String(target.documentName);
        }
        return '';
    }

    /**
     * Checks whether a placeable or document represents a specific Foundry document type.
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    isDocumentOfType(target: any, documentType: string): boolean {
        return this.getDocumentName(target) === documentType;
    }

    /**
     * Resolves a canvas Token placeable from a Token or TokenDocument.
     */
    resolveCanvasToken(target: Token | TokenDocument | null | undefined): Token | null {
        if (!target) return null;
        if (this.isDocumentOfType(target, 'Token')) {
            // Token placeable exposes `.document`; TokenDocument exposes `.object`
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const placeable = (target as any).document ? (target as Token) : ((target as any).object as Token | null);
            if (placeable) return placeable;
            const tokenId = (target as TokenDocument).id;
            if (tokenId && canvas?.ready && canvas.tokens) {
                return canvas.tokens.get(tokenId) ?? null;
            }
        }
        return null;
    }

    /**
     * Returns all currently controlled Token placeables on the active canvas.
     */
    getControlledTokens(): Token[] {
        if (!canvas?.ready || !canvas.tokens?.controlled) return [];
        return [...canvas.tokens.controlled];
    }

    /**
     * Returns all Token placeables currently targeted by the given user.
     */
    getUserTargets(user: User | null = game.user ?? null): Token[] {
        if (!user?.targets) return [];
        return Array.from(user.targets);
    }

    /**
     * Returns the first active canvas Token associated with the given user's assigned character.
     */
    getUserCharacterToken(user: User | null = game.user ?? null): Token | null {
        const character = user?.character;
        if (!character) return null;
        const activeTokens = character.getActiveTokens?.(true, false) ?? [];
        if (activeTokens.length > 0) {
            return activeTokens[0] ?? null;
        }
        if (canvas?.ready && canvas.tokens) {
            const match = canvas.tokens.placeables.find((t: Token) => t.actor?.id === character.id);
            return match ?? null;
        }
        return null;
    }

    /**
     * Returns the currently designated active GM user, if any is connected.
     */
    getActiveGM(): User | null {
        if (game.users?.activeGM) {
            return game.users.activeGM;
        }
        const allUsers = game.users?.contents ?? [];
        return allUsers.find((u: User) => u.isGM && u.active) ?? null;
    }

    /**
     * Returns true when the current client is the designated active GM.
     */
    isActiveGM(): boolean {
        if (!game.user?.isGM) return false;
        const activeGM = this.getActiveGM();
        return Boolean(activeGM && activeGM.id === game.user.id);
    }

    /**
     * Creates a new world-level compendium collection.
     */
    async createWorldCompendium(
        metadata: WorldCompendiumCreateOptions
    ): Promise<CompendiumCollection<'Macro'>> {
        const createFn = this.CompendiumCollectionClass?.createCompendium;
        if (!createFn) {
            throw new Error('CompendiumCollection.createCompendium is unavailable in this Foundry environment.');
        }
        return createFn.call(this.CompendiumCollectionClass, metadata) as Promise<CompendiumCollection<'Macro'>>;
    }

    /**
     * Finds an existing Compendium directory Folder by name (checking module pack folders first, then game.folders).
     */
    findCompendiumDirectoryFolder(folderName: string, referencePackIds: string[] = []): Folder | null {
        const cleanName = folderName.trim();
        if (!cleanName) return null;

        for (const packId of referencePackIds) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const pack = (game.packs as any)?.get(packId) as CompendiumCollection<CompendiumCollection.DocumentName> | undefined;
            if (pack?.folder?.name === cleanName) {
                return pack.folder as unknown as Folder;
            }
        }

        const worldFolders = game.folders?.contents ?? [];
        const match = worldFolders.find(
            (f: Folder) => f.type === 'Compendium' && f.name === cleanName
        );
        return match ?? null;
    }

    /**
     * Assigns a CompendiumCollection into a Compendium directory Folder.
     */
    async setCompendiumDirectoryFolder(
        pack: CompendiumCollection<'Macro'>,
        folder: Folder
    ): Promise<void> {
        if (!pack?.setFolder || !folder) return;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await pack.setFolder(folder as any);
    }

    /**
     * Finds or creates a Folder inside a Macro compendium pack.
     */
    async findOrCreateCompendiumFolder(
        pack: CompendiumCollection<'Macro'>,
        folderName: string
    ): Promise<Folder | null> {
        const cleanName = folderName.trim();
        if (!cleanName) return null;

        const existingFolders = pack.folders?.contents ?? Array.from(pack.folders ?? []);
        const existing = existingFolders.find((f: Folder) => f.name === cleanName);
        if (existing) return existing;

        const wasLocked = Boolean(pack.locked);
        if (wasLocked) {
            await pack.configure({ locked: false });
        }

        try {
            const created = await Folder.create(
                {
                    name: cleanName,
                    type: 'Macro'
                },
                { pack: pack.collection }
            );
            return (created as Folder | undefined) ?? null;
        } finally {
            if (wasLocked) {
                await pack.configure({ locked: true });
            }
        }
    }

    /**
     * Creates a Macro document inside a Macro compendium pack, safely toggling lock state if needed.
     */
    async createMacroInPack(
        pack: CompendiumCollection<'Macro'>,
        data: Macro.CreateData
    ): Promise<Macro | null> {
        const wasLocked = Boolean(pack.locked);
        if (wasLocked) {
            await pack.configure({ locked: false });
        }

        try {
            const created = await Macro.create(data, { pack: pack.collection });
            return (created as Macro | undefined) ?? null;
        } finally {
            if (wasLocked) {
                await pack.configure({ locked: true });
            }
        }
    }

    /**
     * Extracts a clean human-readable label for a TableResult (v13+ schema: name / description).
     */
    getTableResultLabel(result: TableResult): string {
        const name = result.name?.trim() ?? '';
        if (name) return name;

        const description = stripHtmlToText(result.description ?? '');
        if (description) {
            return description.length > 60 ? `${description.slice(0, 57)}...` : description;
        }

        return `Result ${this.getTableResultRangeLabel(result)}`;
    }

    /**
     * Formats the numeric range of a TableResult (e.g. "01-02" or "5").
     */
    getTableResultRangeLabel(result: TableResult): string {
        const range = result.range;
        if (!range) return '?';
        const low = range[0];
        if (low === undefined) return '?';
        const high = range[1] ?? low;
        if (low === high) return String(low);
        return `${low}-${high}`;
    }

    /**
     * Formats options for RollTable#draw / RollTable#drawMany in a version-compliant manner.
     * Subclasses override to handle V13 `rollMode` vs V14 `messageMode`.
     */
    buildDrawOptions(options: Record<string, unknown> = {}): Record<string, unknown> {
        const cleaned = { ...options };
        delete cleaned.context;
        delete cleaned.runMacros;
        return cleaned;
    }

    /**
     * Executes a Macro document with an explicit scope object.
     */
    async executeMacro(macro: Macro, scope: Record<string, unknown>): Promise<unknown> {
        return macro.execute(scope);
    }

    /**
     * Builds a ChatMessage speaker object from a Token or Actor.
     */
    getSpeaker(options: { token?: Token | null; actor?: Actor | null }): ChatMessage.SpeakerData {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const speakerArgs: Record<string, any> = {};
        if (options.token) speakerArgs.token = options.token.document;
        if (options.actor) speakerArgs.actor = options.actor;
        return ChatMessage.getSpeaker(speakerArgs);
    }

    /**
     * Reconstructs a Roll instance from serialized Roll JSON data.
     */
    reconstructRoll(rollJson: Record<string, unknown> | null): Roll.Any | null {
        if (!rollJson) return null;
        try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            return Roll.fromData(rollJson as any);
        } catch (err) {
            log.debug('Failed to reconstruct Roll from JSON payload', err);
            return null;
        }
    }

    /**
     * Returns whether a rendered RollTableSheet is currently in edit mode.
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    isRollTableSheetEditMode(app: any, element: HTMLElement): boolean {
        if (app?.isEditMode !== undefined) {
            return Boolean(app.isEditMode);
        }
        if (app?.mode !== undefined) {
            return app.mode === 'edit';
        }
        return Boolean(element.querySelector('[data-action="openResultSheet"], [data-action="deleteResult"]'));
    }

    /**
     * Returns all result row elements inside a rendered RollTableSheet.
     */
    getRollTableSheetResultRows(element: HTMLElement): HTMLElement[] {
        const tableRows = Array.from(element.querySelectorAll<HTMLElement>('table[data-results] tbody tr[data-result-id]'));
        if (tableRows.length > 0) return tableRows;
        return Array.from(element.querySelectorAll<HTMLElement>('[data-result-id]'));
    }

    /**
     * Locates the action controls container inside a RollTableSheet result row.
     */
    getRollTableRowControlsContainer(row: HTMLElement): HTMLElement | null {
        const explicitControls = row.querySelector<HTMLElement>('td.controls, .result-controls, .table-controls');
        if (explicitControls) return explicitControls;

        const actionButton = row.querySelector<HTMLElement>(
            '[data-action="openResultSheet"], [data-action="deleteResult"], [data-action="lockResult"], [data-action="drawSpecificResult"]'
        );
        if (actionButton?.parentElement) {
            return actionButton.parentElement;
        }

        const cells = row.querySelectorAll<HTMLElement>('td');
        return cells.length > 0 ? cells[cells.length - 1] ?? null : null;
    }

    /**
     * Locates the primary content/label cell inside a RollTableSheet result row for view-mode indicators.
     */
    getRollTableRowLabelContainer(row: HTMLElement): HTMLElement | null {
        const detailsCell = row.querySelector<HTMLElement>('td.details, td.result-details, .result-text, .details');
        if (detailsCell) return detailsCell;

        const cells = row.querySelectorAll<HTMLElement>('td');
        if (cells.length >= 2) {
            return cells[1] ?? null;
        }
        return cells[0] ?? null;
    }

    /**
     * Browses a Foundry data directory via FilePicker.
     */
    async browseDirectory(source: string, target: string): Promise<{ files?: string[] }> {
        const picker = this.FilePickerClass;
        if (!picker?.browse) {
            return { files: [] };
        }
        return picker.browse(source, target);
    }

    mergeObject<T extends object, U extends object>(
        original: T,
        other: U = {} as U,
        options: Record<string, unknown> = {}
    ): T & U {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return foundry.utils.mergeObject(original, other, options as any) as T & U;
    }

    deepClone<T>(obj: T): T {
        return foundry.utils.deepClone(obj) as T;
    }

    randomID(length: number = 16): string {
        return foundry.utils.randomID(length);
    }

    isEmpty(obj: object): boolean {
        return foundry.utils.isEmpty(obj);
    }

    isNewerVersion(v1: string | number, v0: string | number): boolean {
        return foundry.utils.isNewerVersion(v1, v0);
    }
}
