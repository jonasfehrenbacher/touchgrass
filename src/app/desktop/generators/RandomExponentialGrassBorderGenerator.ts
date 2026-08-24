import type { GrassBorderGenerator, GrassBorderGeneratorInput, GrassBorderSlot } from "./GrassBorderGenerator";
import {
    buildCandidateSlots,
    seededRandom,
    slotCoordinateDistance,
    slotSeed,
} from "./GrassBorderGeometry";

export class RandomExponentialGrassBorderGenerator implements GrassBorderGenerator {
    generate(input: GrassBorderGeneratorInput): GrassBorderSlot[] {
        const slots = buildCandidateSlots(input);
        const random = seededRandom(slotSeed(input, "random_exponential"));
        const anchor = slots[Math.floor(random() * slots.length)];

        if (!anchor) {
            return [];
        }

        const diagonal = Math.max(1, Math.hypot(input.width, input.height));
        const scores = new Map<GrassBorderSlot, number>();

        for (const slot of slots) {
            scores.set(slot, this.score(slot, anchor, diagonal, random));
        }

        return [...slots].sort((first, second) => (
            (scores.get(first) ?? 0) - (scores.get(second) ?? 0)
        )).slice(0, input.maxIcons);
    }

    private score(slot: GrassBorderSlot, anchor: GrassBorderSlot, diagonal: number, random: () => number): number {
        const distance = slotCoordinateDistance(slot, anchor) / diagonal;

        return Math.expm1(distance * 4) + random() * 0.45;
    }
}
