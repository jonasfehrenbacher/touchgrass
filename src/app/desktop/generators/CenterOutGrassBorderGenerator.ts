import type { GrassBorderGenerator, GrassBorderGeneratorInput, GrassBorderSlot } from "./GrassBorderGenerator";
import { buildCandidateSlots, interleaveEdgeSlots, slotsByEdge } from "./GrassBorderGeometry";

export class CenterOutGrassBorderGenerator implements GrassBorderGenerator {
    generate(input: GrassBorderGeneratorInput): GrassBorderSlot[] {
        const grouped = slotsByEdge(buildCandidateSlots(input));

        for (const slots of grouped.values()) {
            slots.sort((first, second) => (
                Math.abs(first.edgeOffsetRatio - 0.5) - Math.abs(second.edgeOffsetRatio - 0.5)
            ));
        }

        return interleaveEdgeSlots(grouped, input.maxIcons);
    }
}
