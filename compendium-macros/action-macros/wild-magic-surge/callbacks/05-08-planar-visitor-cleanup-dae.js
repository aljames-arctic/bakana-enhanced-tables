/**
 * Wild Magic: Planar Visitor Cleanup (DAE)
 * Triggered by DAE macro.execute when the 1-minute visitor effect expires ("off").
 * Removes the summoned token document tracked on the effect flag.
 */

const lastArg = args?.[args.length - 1];
const uuid = lastArg?.efData?.flags?.world?.summonedTokenUuid;
if (args?.[0] === "off" && uuid) {
    const doc = await foundry.utils.fromUuid(uuid);
    if (doc) await doc.delete();
}
