export const MODULE_ID = 'bakana-enhanced-tables';
export const MODULE_NAME = "Bakana's Enhanced Tables";
export const MODULE_TLA = 'BET';

export const FLAGS = Object.freeze({
    MACRO_UUID: 'macroUuid',
    MACRO_ENABLED: 'macroEnabled'
});

export const COMPENDIUMS = Object.freeze({
    DEFAULT_WORLD_PACK_NAME: 'bakana-enhanced-tables-macros',
    DEFAULT_WORLD_PACK_LABEL: 'Enhanced Table Macros',
    WORLD_SCRIPTS_PACK: `${MODULE_ID}.world-scripts`,
    MISC_SCRIPTS_PACK: `${MODULE_ID}.misc-scripts`
});

export const SOCKET_FUNCTIONS = Object.freeze({
    EXECUTE_TABLE_MACRO: 'executeTableMacro'
});

export const DEFAULTS = Object.freeze({
    MAX_STACK_DEPTH: 5,
    DETECT_CYCLES: true,
    ORGANIZE_BY_TABLE_FOLDER: true,
    SHOW_VIEW_MODE_INDICATORS: true,
    LOG_VERBOSITY: 'warn'
});
