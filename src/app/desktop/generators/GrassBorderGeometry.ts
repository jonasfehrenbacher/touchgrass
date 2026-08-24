import type { GrassBorderEdge, GrassBorderGenerationPattern } from "../../config";
import type { GrassBorderGeneratorInput, GrassBorderSlot } from "./GrassBorderGenerator";

export const GRASS_BORDER_EDGE_ORDER: GrassBorderEdge[] = ["left", "top", "right", "bottom"];

const ICON_GAP = 8;

export function buildCandidateSlots(input: GrassBorderGeneratorInput): GrassBorderSlot[] {
    if (input.width <= 0 || input.height <= 0 || input.iconSize <= 0 || input.maxIcons <= 0) {
        return [];
    }

    const selected = new Set(input.borders);

    return GRASS_BORDER_EDGE_ORDER.flatMap((edge) => (
        selected.has(edge) ? buildEdgeSlots(edge, input.width, input.height, input.iconSize) : []
    ));
}

export function capSlots(slots: GrassBorderSlot[], maximumIcons: number): GrassBorderSlot[] {
    if (slots.length <= maximumIcons) {
        return slots;
    }

    return Array.from({ length: maximumIcons }, (_, index) => (
        slots[Math.floor(index * slots.length / maximumIcons)]
    ));
}

export function shuffleSlots(slots: GrassBorderSlot[], seed: number): GrassBorderSlot[] {
    const shuffled = [...slots];
    const random = seededRandom(seed);

    for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(random() * (index + 1));
        [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
    }

    return shuffled;
}

export function seededRandom(seed: number): () => number {
    let state = seed >>> 0;

    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

export function nextRandomSeed(random: () => number): number {
    return Math.floor(random() * 4294967296);
}

export function slotSeed(
    input: GrassBorderGeneratorInput,
    pattern: GrassBorderGenerationPattern,
): number {
    return hashString([
        input.width,
        input.height,
        input.iconSize,
        input.maxIcons,
        input.generationSeed,
        input.borders.join(","),
        pattern,
    ].join(":"));
}

export function slotsByEdge(slots: GrassBorderSlot[]): Map<GrassBorderEdge, GrassBorderSlot[]> {
    const grouped = new Map<GrassBorderEdge, GrassBorderSlot[]>();

    for (const edge of GRASS_BORDER_EDGE_ORDER) {
        const edgeSlots = slots.filter((slot) => slot.edge === edge);

        if (edgeSlots.length > 0) {
            grouped.set(edge, edgeSlots);
        }
    }

    return grouped;
}

export function interleaveEdgeSlots(
    groupedSlots: Map<GrassBorderEdge, GrassBorderSlot[]>,
    maximumIcons: number,
): GrassBorderSlot[] {
    const result: GrassBorderSlot[] = [];

    while (result.length < maximumIcons && groupedSlots.size > 0) {
        for (const edge of GRASS_BORDER_EDGE_ORDER) {
            const slots = groupedSlots.get(edge);

            if (!slots) {
                continue;
            }

            const slot = slots.shift();
            if (slot) {
                result.push(slot);
            }

            if (slots.length === 0) {
                groupedSlots.delete(edge);
            }

            if (result.length >= maximumIcons) {
                break;
            }
        }
    }

    return result;
}

export function slotCoordinateDistance(
    first: GrassBorderSlot,
    second: GrassBorderSlot,
): number {
    return Math.hypot(first.x - second.x, first.y - second.y);
}

export function distanceToNearestCorner(slot: GrassBorderSlot): number {
    return Math.min(slot.edgeOffsetRatio, 1 - slot.edgeOffsetRatio);
}

function buildEdgeSlots(
    edge: GrassBorderEdge,
    width: number,
    height: number,
    size: number,
): GrassBorderSlot[] {
    const length = edge === "left" || edge === "right" ? height : width;
    const count = Math.max(1, Math.floor(length / (size + ICON_GAP)));
    const slots: GrassBorderSlot[] = [];

    for (let index = 0; index < count; index += 1) {
        const edgeOffsetRatio = (index + 0.5) / count;
        slots.push(slotForEdge(edge, index, count, edgeOffsetRatio, width, height, size));
    }

    return slots;
}

function slotForEdge(
    edge: GrassBorderEdge,
    index: number,
    count: number,
    edgeOffsetRatio: number,
    width: number,
    height: number,
    size: number,
): GrassBorderSlot {
    const inset = size / 2;
    const offset = edgeOffsetRatio * (edge === "left" || edge === "right" ? height : width);
    const id = `${edge}-${index}-${count}`;

    if (edge === "left") {
        return { id, edge, x: inset, y: offset, rotation: 90, edgeOffsetRatio };
    }

    if (edge === "top") {
        return { id, edge, x: offset, y: inset, rotation: 180, edgeOffsetRatio };
    }

    if (edge === "right") {
        return { id, edge, x: width - inset, y: offset, rotation: -90, edgeOffsetRatio };
    }

    return { id, edge, x: offset, y: height - inset, rotation: 0, edgeOffsetRatio };
}

function hashString(value: string): number {
    let hash = 2166136261;

    for (let index = 0; index < value.length; index += 1) {
        hash ^= value.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
    }

    return hash >>> 0;
}
