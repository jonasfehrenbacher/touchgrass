import type { GrassBorderGenerator, GrassBorderGeneratorInput, GrassBorderSlot } from "./GrassBorderGenerator";
import {
    buildCandidateSlots,
    distanceToNearestCorner,
    interleaveEdgeSlots,
    slotsByEdge,
} from "./GrassBorderGeometry";

export class CornersInGrassBorderGenerator implements GrassBorderGenerator {
    generate(input: GrassBorderGeneratorInput): GrassBorderSlot[] {
        const grouped = slotsByEdge(buildCandidateSlots(input));

        for (const slots of grouped.values()) {
            slots.sort((first, second) => (
                distanceToNearestCorner(first) - distanceToNearestCorner(second)
            ));
        }

        return interleaveEdgeSlots(grouped, input.maxIcons);
    }
}
