import { SceneComponent } from '../core/SceneComponent.ts';
import { ExtrudedBuilding } from './ExtrudedBuilding.ts';
import { GapFillerBuilding } from './GapFillerBuilding.ts';
import { OneTimesSquare } from './refined/OneTimesSquare.ts';
import { ParamountBuilding } from './refined/ParamountBuilding.ts';
import { NypdSubstation } from './refined/NypdSubstation.ts';
import { TimesSquarePlaza1500 } from './refined/TimesSquarePlaza1500.ts';
import { MarriottMarquis } from './refined/MarriottMarquis.ts';

/** Refined buildings by record id (docs/building-refinement.md). */
const REFINED: Record<string, typeof ExtrudedBuilding> = {
  'bin-1022581': OneTimesSquare,
  'bin-1024706': ParamountBuilding,
  'bin-1088995': NypdSubstation,
  'bin-1022610': TimesSquarePlaza1500,
  'bin-1024727': MarriottMarquis,
};

export const createBuilding = (
  record: BuildingRecord,
  edges: boolean,
): ExtrudedBuilding => {
  if (record.source === 'fictional-gap-filler') return new GapFillerBuilding(record);
  const Refined = REFINED[record.id];
  return Refined ? new Refined(record, { edges }) : new ExtrudedBuilding(record, { edges });
};
import type { BuildingRecord } from '../buildings/types.ts';

/** A set of buildings rendered as one layer (core / outside / gap-fillers). */
export class BuildingLayer extends SceneComponent {
  readonly buildings: ExtrudedBuilding[];

  constructor(name: string, records: readonly BuildingRecord[], edges: boolean) {
    super(name);
    this.buildings = records.map((record) => createBuilding(record, edges));
    for (const building of this.buildings) building.addTo(this.group);
  }
}
