import type { GrassBorderGenerator, GrassBorderGeneratorInput, GrassBorderSlot } from "./GrassBorderGenerator";
import {
    buildCandidateSlots,
    seededRandom,
    shuffleSlots,
    slotCoordinateDistance,
    slotSeed,
} from "./GrassBorderGeometry";

export class ClusteredGrassBorderGenerator implements GrassBorderGenerator {
    generate(input: GrassBorderGeneratorInput): GrassBorderSlot[] {
        const slots = buildCandidateSlots(input);
        const random = seededRandom(slotSeed(input, "clustered"));
        const shuffled = shuffleSlots(slots, slotSeed(input, "clustered"));
        const clusterCount = Math.max(1, Math.min(input.borders.length * 2, Math.ceil(input.maxIcons / 12)));
        const anchors = shuffled.slice(0, clusterCount);
        const scores = new Map<GrassBorderSlot, number>();

        for (const slot of slots) {
            scores.set(slot, this.score(slot, anchors, random));
        }

        return [...slots].sort((first, second) => (
            (scores.get(first) ?? 0) - (scores.get(second) ?? 0)
        )).slice(0, input.maxIcons);
    }

    private score(slot: GrassBorderSlot, anchors: GrassBorderSlot[], random: () => number): number {
        const distance = Math.min(...anchors.map((anchor) => slotCoordinateDistance(slot, anchor)));

        return distance + random() * 32;
    }
}
