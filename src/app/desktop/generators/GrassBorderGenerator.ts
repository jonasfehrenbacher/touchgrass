import type { GrassBorderEdge } from "../../config";

export interface GrassBorderSlot {
    id: string;
    edge: GrassBorderEdge;
    x: number;
    y: number;
    rotation: number;
    edgeOffsetRatio: number;
}

export interface GrassBorderGeneratorInput {
    width: number;
    height: number;
    iconSize: number;
    borders: GrassBorderEdge[];
    maxIcons: number;
    generationSeed: number;
}

export interface GrassBorderGenerator {
    generate(input: GrassBorderGeneratorInput): GrassBorderSlot[];
}
