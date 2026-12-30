/**
 * Base class for third-party module adapters.
 */
export class BaseModuleAdapter {
    readonly moduleId: string;

    constructor(moduleId: string) {
        this.moduleId = moduleId;
    }

    get isActive(): boolean {
        return Boolean(game.modules?.get(this.moduleId)?.active);
    }
}
