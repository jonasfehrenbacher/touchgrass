import type { GrassBorderGenerationPattern } from "../../config";
import type { GrassBorderGenerator } from "./GrassBorderGenerator";
import { BalancedGrassBorderGenerator } from "./BalancedGrassBorderGenerator";
import { CenterOutGrassBorderGenerator } from "./CenterOutGrassBorderGenerator";
import { ClusteredGrassBorderGenerator } from "./ClusteredGrassBorderGenerator";
import { CornersInGrassBorderGenerator } from "./CornersInGrassBorderGenerator";
import { OrderedGrassBorderGenerator } from "./OrderedGrassBorderGenerator";
import { RandomAlternatingBordersGrassBorderGenerator } from "./RandomAlternatingBordersGrassBorderGenerator";
import { RandomExponentialGrassBorderGenerator } from "./RandomExponentialGrassBorderGenerator";
import { RandomGrassBorderGenerator } from "./RandomGrassBorderGenerator";

export class GrassBorderGeneratorFactory {
    static create(pattern: GrassBorderGenerationPattern): GrassBorderGenerator {
        if (pattern === "random") {
            return new RandomGrassBorderGenerator();
        }

        if (pattern === "random_alternating_borders") {
            return new RandomAlternatingBordersGrassBorderGenerator();
        }

        if (pattern === "random_exponential") {
            return new RandomExponentialGrassBorderGenerator();
        }

        if (pattern === "center_out") {
            return new CenterOutGrassBorderGenerator();
        }

        if (pattern === "corners_in") {
            return new CornersInGrassBorderGenerator();
        }

        if (pattern === "balanced") {
            return new BalancedGrassBorderGenerator();
        }

        if (pattern === "clustered") {
            return new ClusteredGrassBorderGenerator();
        }

        return new OrderedGrassBorderGenerator();
    }
}
