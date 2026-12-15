import { ExtrudedBuilding } from './ExtrudedBuilding.ts';
import type { BuildingRecord } from '../buildings/types.ts';

/**
 * A fictional building sealing a street exit of the closed grid.
 * Same extrusion as a real building; the slate colour family and the
 * record's notes mark it as invented. Refinement: plausible facade/signage.
 */
export class GapFillerBuilding extends ExtrudedBuilding {
  constructor(record: BuildingRecord) {
    super(record, { edges: true });
    this.group.name = `gap-filler:${record.id}`;
  }
}
