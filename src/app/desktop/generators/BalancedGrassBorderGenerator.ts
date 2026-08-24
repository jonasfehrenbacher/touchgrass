import type { GrassBorderGenerator, GrassBorderGeneratorInput, GrassBorderSlot } from "./GrassBorderGenerator";
import {
    buildCandidateSlots,
    capSlots,
    interleaveEdgeSlots,
    slotsByEdge,
} from "./GrassBorderGeometry";

export class BalancedGrassBorderGenerator implements GrassBorderGenerator {
    generate(input: GrassBorderGeneratorInput): GrassBorderSlot[] {
        const grouped = slotsByEdge(capSlots(buildCandidateSlots(input), input.maxIcons));

        return interleaveEdgeSlots(grouped, input.maxIcons);
    }
}
