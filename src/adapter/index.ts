import {
    initializeFoundryAdapter,
    BaseFoundryAdapter,
    FoundryV13Adapter,
    FoundryV14Adapter
} from './foundry/index.js';
import type { WorldCompendiumCreateOptions } from './foundry/base-foundry-adapter.js';
import { SocketlibModuleAdapter, socketlibAdapter } from './module/index.js';
import { log } from '../lib/logger.js';

/**
 * Unified Adapter Singleton for Bakana's Enhanced Tables.
 * Centralizes Foundry v13/v14 platform calls and third-party module integrations (socketlib).
 */
class Adapter {
    foundry: BaseFoundryAdapter;
    socketlib: SocketlibModuleAdapter;

    constructor() {
        this.foundry = new FoundryV13Adapter();
        this.socketlib = socketlibAdapter;
    }

    init(): void {
        this.foundry = initializeFoundryAdapter();
        log.info(`Unified Adapter initialized [Foundry: v${this.foundry.generation}]`);
    }

    get generation(): number {
        return this.foundry.generation;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    get DialogV2(): any {
        return this.foundry.DialogV2;
    }

    async fromUuid(uuid: string): Promise<foundry.abstract.Document.Any | null> {
        return this.foundry.fromUuid(uuid);
    }

    fromUuidSync(uuid: string): foundry.abstract.Document.Any | null {
        return this.foundry.fromUuidSync(uuid);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    getDocumentName(target: any): string {
        return this.foundry.getDocumentName(target);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    isDocumentOfType(target: any, documentType: string): boolean {
        return this.foundry.isDocumentOfType(target, documentType);
    }

    resolveCanvasToken(target: Token | TokenDocument | null | undefined): Token | null {
        return this.foundry.resolveCanvasToken(target);
    }

    getControlledTokens(): Token[] {
        return this.foundry.getControlledTokens();
    }

    getUserTargets(user: User | null = game.user ?? null): Token[] {
        return this.foundry.getUserTargets(user);
    }

    getUserCharacterToken(user: User | null = game.user ?? null): Token | null {
        return this.foundry.getUserCharacterToken(user);
    }

    getActiveGM(): User | null {
        return this.foundry.getActiveGM();
    }

    isActiveGM(): boolean {
        return this.foundry.isActiveGM();
    }

    async createWorldCompendium(
        metadata: WorldCompendiumCreateOptions
    ): Promise<CompendiumCollection<'Macro'>> {
        return this.foundry.createWorldCompendium(metadata);
    }

    findCompendiumDirectoryFolder(folderName: string, referencePackIds: string[] = []): Folder | null {
        return this.foundry.findCompendiumDirectoryFolder(folderName, referencePackIds);
    }

    async setCompendiumDirectoryFolder(
        pack: CompendiumCollection<'Macro'>,
        folder: Folder
    ): Promise<void> {
        return this.foundry.setCompendiumDirectoryFolder(pack, folder);
    }

    async findOrCreateCompendiumFolder(
        pack: CompendiumCollection<'Macro'>,
        folderName: string
    ): Promise<Folder | null> {
        return this.foundry.findOrCreateCompendiumFolder(pack, folderName);
    }

    async createMacroInPack(
        pack: CompendiumCollection<'Macro'>,
        data: Macro.CreateData
    ): Promise<Macro | null> {
        return this.foundry.createMacroInPack(pack, data);
    }

    getTableResultLabel(result: TableResult): string {
        return this.foundry.getTableResultLabel(result);
    }

    getTableResultRangeLabel(result: TableResult): string {
        return this.foundry.getTableResultRangeLabel(result);
    }

    buildDrawOptions(options: Record<string, unknown> = {}): Record<string, unknown> {
        return this.foundry.buildDrawOptions(options);
    }

    async executeMacro(macro: Macro, scope: Record<string, unknown>): Promise<unknown> {
        return this.foundry.executeMacro(macro, scope);
    }

    getSpeaker(options: { token?: Token | null; actor?: Actor | null }): ChatMessage.SpeakerData {
        return this.foundry.getSpeaker(options);
    }

    reconstructRoll(rollJson: Record<string, unknown> | null): Roll.Any | null {
        return this.foundry.reconstructRoll(rollJson);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    isRollTableSheetEditMode(app: any, element: HTMLElement): boolean {
        return this.foundry.isRollTableSheetEditMode(app, element);
    }

    getRollTableSheetResultRows(element: HTMLElement): HTMLElement[] {
        return this.foundry.getRollTableSheetResultRows(element);
    }

    getRollTableRowControlsContainer(row: HTMLElement): HTMLElement | null {
        return this.foundry.getRollTableRowControlsContainer(row);
    }

    getRollTableRowLabelContainer(row: HTMLElement): HTMLElement | null {
        return this.foundry.getRollTableRowLabelContainer(row);
    }

    async browseDirectory(source: string, target: string): Promise<{ files?: string[] }> {
        return this.foundry.browseDirectory(source, target);
    }

    mergeObject<T extends object, U extends object>(
        original: T,
        other: U = {} as U,
        options: Record<string, unknown> = {}
    ): T & U {
        return this.foundry.mergeObject(original, other, options);
    }

    deepClone<T>(obj: T): T {
        return this.foundry.deepClone(obj);
    }

    randomID(length: number = 16): string {
        return this.foundry.randomID(length);
    }

    isEmpty(obj: object): boolean {
        return this.foundry.isEmpty(obj);
    }

    isNewerVersion(v1: string | number, v0: string | number): boolean {
        return this.foundry.isNewerVersion(v1, v0);
    }
}

export const adapter = new Adapter();
export { Adapter, BaseFoundryAdapter, FoundryV13Adapter, FoundryV14Adapter, SocketlibModuleAdapter };
