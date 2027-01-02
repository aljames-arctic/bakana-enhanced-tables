/**
 * Wild Magic: Astral Jaunt Return (DAE)
 * Triggered by DAE macro.execute when the Astral Jaunt effect expires ("off").
 * Restores the caster token's saved position and visibility.
 */

const lastArg = args?.[args.length - 1];
const flags = lastArg?.efData?.flags?.world;
if (args?.[0] === "off" && flags?.tokenUuid && flags?.savedPos) {
    const doc = await foundry.utils.fromUuid(flags.tokenUuid);
    if (doc) {
        await doc.update({
            x: flags.savedPos.x,
            y: flags.savedPos.y,
            hidden: flags.savedPos.hidden
        });
    }
}
