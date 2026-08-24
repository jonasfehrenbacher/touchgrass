import type { GrassBorderEdge } from "../../config";
import type { GrassBorderGenerator, GrassBorderGeneratorInput, GrassBorderSlot } from "./GrassBorderGenerator";
import {
    GRASS_BORDER_EDGE_ORDER,
    buildCandidateSlots,
    nextRandomSeed,
    seededRandom,
    shuffleSlots,
    slotSeed,
} from "./GrassBorderGeometry";

export class RandomAlternatingBordersGrassBorderGenerator implements GrassBorderGenerator {
    generate(input: GrassBorderGeneratorInput): GrassBorderSlot[] {
        const random = seededRandom(slotSeed(input, "random_alternating_borders"));
        const candidates = buildCandidateSlots(input);
        const slotsByEdge = new Map<GrassBorderEdge, GrassBorderSlot[]>();
        const orderedSlots: GrassBorderSlot[] = [];
        let previousEdge: GrassBorderEdge | null = null;

        for (const edge of GRASS_BORDER_EDGE_ORDER) {
            const edgeSlots = shuffleSlots(
                candidates.filter((slot) => slot.edge === edge),
                nextRandomSeed(random),
            );

            if (edgeSlots.length > 0) {
                slotsByEdge.set(edge, edgeSlots);
            }
        }

        while (orderedSlots.length < input.maxIcons && slotsByEdge.size > 0) {
            const edges = [...slotsByEdge.keys()];
            const candidateEdges = edges.filter((edge) => edge !== previousEdge);
            const selectableEdges = candidateEdges.length > 0 ? candidateEdges : edges;
            const edge = selectableEdges[Math.floor(random() * selectableEdges.length)];
            const edgeSlots = slotsByEdge.get(edge);

            if (!edgeSlots) {
                continue;
            }

            const slot = edgeSlots.shift();
            if (slot) {
                orderedSlots.push(slot);
                previousEdge = edge;
            }

            if (edgeSlots.length === 0) {
                slotsByEdge.delete(edge);
            }
        }

        return orderedSlots;
    }
}
