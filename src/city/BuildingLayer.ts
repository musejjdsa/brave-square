import { SceneComponent } from '../core/SceneComponent.ts';
import { ExtrudedBuilding } from './ExtrudedBuilding.ts';
import { GapFillerBuilding } from './GapFillerBuilding.ts';
import type { BuildingRecord } from '../buildings/types.ts';

/** A set of buildings rendered as one layer (core / outside / gap-fillers). */
export class BuildingLayer extends SceneComponent {
  readonly buildings: ExtrudedBuilding[];

  constructor(name: string, records: readonly BuildingRecord[], edges: boolean) {
    super(name);
    this.buildings = records.map((record) =>
      record.source === 'fictional-gap-filler'
        ? new GapFillerBuilding(record)
        : new ExtrudedBuilding(record, { edges }),
    );
    for (const building of this.buildings) building.addTo(this.group);
  }
}
