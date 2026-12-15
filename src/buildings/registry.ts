// INTERIM registry for early GitHub Pages progress builds.
// Imports only the core buildings published so far (landmarks + large
// core towers/theatres/hotels, most recognizable first). Replaced by
// the generated full registry as remaining building batches land.
// Regenerate full version: npm run data:buildings

import type { BuildingRecord } from './types.ts';
import { building as import0 } from './core/one-times-square-bin-1022581.ts';
import { building as import1 } from './core/3-times-square-thomson-reuters-building-bin-1024686.ts';
import { building as import2 } from './core/4-times-square-one-five-one-bin-1085682.ts';
import { building as import3 } from './core/5-times-square-bin-1024656.ts';
import { building as import4 } from './core/7-times-square-times-square-tower-bin-1086069.ts';
import { building as import5 } from './core/8-times-square-bin-1022573.ts';
import { building as import6 } from './core/renaissance-new-york-times-square-hotel-bin-1024757.ts';
import { building as import7 } from './core/1500-broadway-times-square-plaza-bin-1022610.ts';
import { building as import8 } from './core/1515-broadway-one-astor-plaza-bin-1024714.ts';
import { building as import9 } from './core/new-york-marriott-marquis-bin-1024727.ts';
import { building as import10 } from './core/1540-broadway-bin-1076844.ts';
import { building as import11 } from './core/1560-broadway-actors-equity-building-bin-1022661.ts';
import { building as import12 } from './core/1585-broadway-morgan-stanley-building-bin-1076193.ts';
import { building as import13 } from './core/the-knickerbocker-hotel-bin-1022579.ts';
import { building as import14 } from './core/bank-of-america-tower-bin-1087268.ts';
import { building as import15 } from './core/w-new-york-times-square-bin-1024742.ts';
import { building as import16 } from './core/hilton-new-york-times-square-bin-1024665.ts';
import { building as import17 } from './core/row-nyc-hotel-bin-1024711.ts';
import { building as import18 } from './core/americas-tower-offices-bin-1076173.ts';
import { building as import19 } from './core/1095-avenue-of-the-americas-bin-1087119.ts';
import { building as import20 } from './core/1095-avenue-of-the-americas-bin-1090617.ts';
import { building as import21 } from './core/640-8-avenue-bin-1087978.ts';
import { building as import22 } from './core/celanese-building-bin-1022678.ts';
import { building as import23 } from './core/hyatt-centric-times-square-new-york-bin-1089796.ts';
import { building as import24 } from './core/j-p-stevens-company-tower-bin-1083717.ts';
import { building as import25 } from './core/1133-avenue-of-the-americas-bin-1080824.ts';
import { building as import26 } from './core/270-west-43-street-bin-1087141.ts';
import { building as import27 } from './core/145-west-47th-street-bin-1090823.ts';
import { building as import28 } from './core/1155-avenue-of-the-americas-bin-1022631.ts';
import { building as import29 } from './core/770-8-avenue-bin-1086225.ts';
import { building as import30 } from './core/247-west-46-street-bin-1024736.ts';
import { building as import31 } from './core/millennium-times-square-new-york-bin-1085016.ts';
import { building as import32 } from './core/120-west-45-street-bin-1069581.ts';
import { building as import33 } from './core/double-tree-guest-suites-bin-1085493.ts';
import { building as import34 } from './core/234-west-42-street-bin-1080837.ts';
import { building as import35 } from './core/bryant-theatre-bin-1022577.ts';
import { building as import36 } from './core/1501-broadway-bin-1024706.ts';
import { building as import37 } from './core/150-west-48th-street-bin-1091592.ts';
import { building as import38 } from './core/136-west-42-street-bin-1022578.ts';
import { building as import39 } from './core/114-west-47-street-bin-1022667.ts';
import { building as import40 } from './core/candler-building-bin-1024663.ts';
import { building as import41 } from './core/711-7-avenue-bin-1091979.ts';
import { building as import42 } from './core/229-west-43-street-bin-1088760.ts';
import { building as import43 } from './core/250-west-43-street-bin-1085096.ts';
import { building as import44 } from './core/hotel-edison-bin-1076192.ts';
import { building as import45 } from './core/paramount-hotel-bin-1024737.ts';
import { building as import46 } from './core/eltinge-theatre-bin-1024669.ts';
import { building as import47 } from './core/660-8-avenue-bin-1087142.ts';

/** Core buildings published so far, most recognizable first. */
export const CORE_BUILDINGS: readonly BuildingRecord[] = [
  import0,
  import1,
  import2,
  import3,
  import4,
  import5,
  import6,
  import7,
  import8,
  import9,
  import10,
  import11,
  import12,
  import13,
  import14,
  import15,
  import16,
  import17,
  import18,
  import19,
  import20,
  import21,
  import22,
  import23,
  import24,
  import25,
  import26,
  import27,
  import28,
  import29,
  import30,
  import31,
  import32,
  import33,
  import34,
  import35,
  import36,
  import37,
  import38,
  import39,
  import40,
  import41,
  import42,
  import43,
  import44,
  import45,
  import46,
  import47,
];

/** Outside-ring buildings: not yet published in this progress build. */
export const OUTSIDE_BUILDINGS: readonly BuildingRecord[] = [];

/** Gap-filler buildings: not yet published in this progress build. */
export const GAP_FILLER_BUILDINGS: readonly BuildingRecord[] = [];

export const ALL_BUILDINGS: readonly BuildingRecord[] = [
  ...CORE_BUILDINGS,
  ...OUTSIDE_BUILDINGS,
  ...GAP_FILLER_BUILDINGS,
];
