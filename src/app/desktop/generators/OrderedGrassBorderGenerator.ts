import type { GrassBorderGenerator, GrassBorderGeneratorInput, GrassBorderSlot } from "./GrassBorderGenerator";
import { buildCandidateSlots, capSlots } from "./GrassBorderGeometry";

export class OrderedGrassBorderGenerator implements GrassBorderGenerator {
    generate(input: GrassBorderGeneratorInput): GrassBorderSlot[] {
        return capSlots(buildCandidateSlots(input), input.maxIcons);
    }
}
