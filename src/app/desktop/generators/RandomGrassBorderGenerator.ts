import type { GrassBorderGenerator, GrassBorderGeneratorInput, GrassBorderSlot } from "./GrassBorderGenerator";
import { buildCandidateSlots, shuffleSlots, slotSeed } from "./GrassBorderGeometry";

export class RandomGrassBorderGenerator implements GrassBorderGenerator {
    generate(input: GrassBorderGeneratorInput): GrassBorderSlot[] {
        return shuffleSlots(buildCandidateSlots(input), slotSeed(input, "random")).slice(0, input.maxIcons);
    }
}
