/**
 * Curated building metadata overrides — HAND-MAINTAINED, do not regenerate.
 *
 * scripts/fetch-building-data.ts merges these into the generated building
 * files (by BIN), so names, tenants and refinement notes survive
 * `npm run data:buildings`. Tenant names are only recorded where verified
 * against a checked source; `tenantSource` says which source and as of when.
 * Former tenants are kept separate and always labelled former. Where a
 * current tenant could not be verified, tenants stays empty and the
 * generated comment says "not recorded in source data" rather than guessing.
 *
 * Researched 2026-12-15 against official building/tenant pages, Wikipedia,
 * and dated trade-press reporting (Commercial Observer, CoStar, etc.).
 */

export interface BuildingOverride {
  /** Verified common/official name (overrides the BUILDING dataset name). */
  name?: string;
  /** Alternate address people actually use, e.g. "4 Times Square". */
  alsoKnownAs?: string;
  tenants?: readonly string[];
  formerTenants?: readonly string[];
  /** Where the tenant/name info was verified, with as-of date. */
  tenantSource?: string;
  /** Notable features relevant to later refinement. */
  features?: readonly string[];
  /** Force this building into its own file regardless of size. */
  ownFile?: boolean;
}

/** Keyed by BIN (string). */
export const BUILDING_OVERRIDES: Readonly<Record<string, BuildingOverride>> = {
  // -- Broadway landmarks ---------------------------------------------------
  '1022610': {
    name: '1500 Broadway (Times Square Plaza)',
    tenants: [],
    formerTenants: [
      'ABC Times Square Studios / Good Morning America (1999–2025; moved to 7 Hudson Square June 2025)',
      'Nasdaq (left summer 2025)',
      'Edelman (until 2009)',
    ],
    tenantSource:
      'Wikipedia "1500 Broadway" and Commercial Observer, Mar 2025 (GMA + Nasdaq leaving); ' +
      'no verified replacement anchor tenant as of Dec 2026. Accessed 2026-12-15.',
    features: [
      'Curving ~4,000 sq ft screen on the NW corner, pair of news tickers, ' +
        'and several large signs — prime candidates for blank sign planes.',
      'Glass-fronted former Good Morning America studio at the base (vacant since 2025).',
      'Note: the curved Nasdaq MarketSite sign is on 4 Times Square, not here.',
    ],
    ownFile: true,
  },
  '1024714': {
    name: '1515 Broadway (One Astor Plaza)',
    tenants: [
      'Paramount Skydance (major office presence; corporate HQ moved to Los Angeles in 2025)',
      'Minskoff Theatre (The Lion King)',
      'Palladium Times Square (event venue)',
      'Studio 1515 (Paramount studio space, former MTV Studios)',
    ],
    formerTenants: [
      'W. T. Grant headquarters (until 1976)',
      'Viacom / Paramount Global corporate HQ (until 2025)',
      'MTV Studios / Total Request Live (1998–2008)',
    ],
    tenantSource:
      'Wikipedia "1515 Broadway"; CoStar 2025-12-08 (Paramount HQ move, presence retained); ' +
      'Broadway Direct (Lion King at Minskoff, Dec 2026). Accessed 2026-12-15.',
    features: [
      'Low podium with huge signage + setback dark-glass tower; the single ' +
        'extrusion overstates the tower footprint — split podium/tower when refining.',
      'Minskoff Theatre entrance and marquee on W 45th St.',
    ],
    ownFile: true,
  },
  '1024727': {
    name: 'New York Marriott Marquis',
    alsoKnownAs: '1535 Broadway',
    tenants: [
      'Marriott International (hotel, ~1,970 rooms)',
      'Marquis Theatre — Stranger Things: The First Shadow (Playbill, 2026-12-15; Nederlander Organization)',
      'The View revolving restaurant (47th/48th floors, reopened Feb 2025)',
    ],
    formerTenants: [],
    tenantSource:
      'Wikipedia "New York Marriott Marquis"; official Marriott hotel page. Accessed 2026-12-15.',
    features: [
      'Two wings (45th/46th) + 8-story podium; freestanding elevator core ' +
        'with exterior glass cabs; curving drum over the Broadway marquee.',
      'Built on the site of five demolished historic theatres (Astor, Bijou, ' +
        'Gaiety/Victoria, Helen Hayes, Morosco).',
    ],
    ownFile: true,
  },
  '1076844': {
    name: '1540 Broadway',
    alsoKnownAs: 'formerly Bertelsmann Building (PLUTO address 1538 Broadway)',
    tenants: [
      'Pandora North American HQ (renewed/expanded Mar 2026)',
      'Adobe (as of Jan 2026)',
      'Schrödinger (as of Jan 2026)',
      'Woori Bank New York Agency (signed Mar 2026)',
      'Comcast advertising/technology arm (signed late 2026, incoming)',
    ],
    formerTenants: [
      'Bertelsmann North American HQ (1992–2004)',
      'Planet Hollywood (closed Aug 2021)',
    ],
    tenantSource:
      'Wikipedia "1540 Broadway"; Commercial Observer Jan + Mar 2026 lease reporting. ' +
      'Accessed 2026-12-15.',
    features: [
      'Prow-shaped Broadway end topped by a skeletal spire/frame evoking ' +
        'billboard scaffolding — spire is above roof height, not modelled in v1.',
      'Multiple setbacks above a ~60 ft retail base with large signs.',
    ],
    ownFile: true,
  },
  '1022661': {
    name: "1560 Broadway (Actors' Equity Building)",
    tenants: [
      "Actors' Equity Association (headquarters)",
      'Actors Federal Credit Union',
      'Broadway Cares/Equity Fights AIDS',
      'Jewish Broadcasting Service (extension signed June 2025)',
      'Times Square Alliance (as of 2024 listing)',
    ],
    formerTenants: [
      'Embassy Theatre cinema (1925–1997), then Times Square Visitors Center (1998–2014)',
    ],
    tenantSource:
      'GFP Real Estate property page; Commercial Observer June 2025; ' +
      'Wikipedia "Embassy Theatre (New York City)". Accessed 2026-12-15.',
    features: [
      'Wraparound LED signage on the Broadway facade/rooftop; former ' +
        'landmarked Embassy Theatre interior at ground level.',
      'Connected to the I. Miller Building (1552 Broadway) in a 2014 redevelopment.',
    ],
    ownFile: true,
  },
  '1076193': {
    name: '1585 Broadway (Morgan Stanley Building)',
    tenants: ['Morgan Stanley (owner-occupier, headquarters since 1995)'],
    formerTenants: ['Proskauer Rose (until 2010)'],
    tenantSource: 'Wikipedia "1585 Broadway". Accessed 2026-12-15.',
    features: [
      'Low diagonal Broadway-aligned base with three horizontal stock-ticker ' +
        'bands, corner market boards and curved world-time signs — signature ' +
        'signage to model when refining.',
      'Setback tower aligned to the street grid; glass gable roof.',
    ],
    ownFile: true,
  },
  '1022569': {
    name: '1441 Broadway (10 Times Square)',
    tenants: [
      'NYC Alliance (HQ lease signed Mar 2026)',
      'SpotCo and The Pekoe Group (theatre marketing, as of Dec 2025)',
      'Creative Collective @ 1441 (theatre co-working, opened Dec 2025)',
    ],
    formerTenants: ['Liz Claiborne HQ (historic)', 'Tommy Hilfiger (historic)'],
    tenantSource:
      'Official 1441broadway.com; Dec 2025 / 2026 lease and sale reporting. Accessed 2026-12-15.',
    features: [
      'Art Deco tiered "wedding-cake" setbacks; 2018 glass-box retail base.',
    ],
    ownFile: true,
  },
  '1022579': {
    name: 'The Knickerbocker Hotel',
    alsoKnownAs: '6 Times Square / 1466 Broadway (PLUTO address 1462 Broadway)',
    tenants: ['The Knickerbocker Hotel (reopened 2015; managed by Highgate; Leading Hotels of the World)'],
    formerTenants: [
      'Newsweek headquarters (1940–1959)',
      'The Gap flagship store (former)',
    ],
    tenantSource:
      'Wikipedia "The Knickerbocker Hotel"; official theknickerbocker.com. Accessed 2026-12-15.',
    features: [
      'Landmarked Beaux-Arts facade with mansard roof and rooftop bar; ' +
        'no large modern LED wrap.',
    ],
    ownFile: true,
  },

  // -- Times Square-numbered towers -----------------------------------------
  '1022581': {
    name: 'One Times Square',
    alsoKnownAs: '1475 Broadway',
    tenants: [
      'Jamestown (owner/operator)',
      'Times Travel immersive experience + Times Square Skywalk viewing deck (opened Aug 2026)',
      'iCandy NYC attraction',
    ],
    formerTenants: [
      'The New York Times headquarters (original occupant, 1904)',
      'Mostly vacant offices for decades before the 2022–2025 redevelopment',
    ],
    tenantSource:
      'Official onetimessquare.com press release, Aug 2026; CoStar Dec 2025; ' +
      'ENR redevelopment report. Accessed 2026-12-15.',
    features: [
      'New Year’s Eve Ball Drop mast and ball on the roof — above the ' +
        '337 ft recorded roof height, not modelled in v1.',
      'Triangular/trapezoidal footprint between Broadway and 7th Ave; ' +
        'facades are largely LED sign surfaces; 19th-floor cantilevered ' +
        'viewing deck added in the redevelopment.',
    ],
    ownFile: true,
  },
  '1088995': {
    name: 'NYPD Times Square Substation',
    alsoKnownAs: '1479 Broadway',
    tenants: ['New York City Police Department (Times Square Substation)'],
    formerTenants: ['Times Square Information Center (1957-1993)'],
    tenantSource:
      'NYC/NYPD Nov 2018 substation reopening release; address listings. ' +
      'Accessed 2026-12-16.',
    features: [
      'Single-storey glass-and-steel kiosk north of One Times Square; ' +
        'Meshekoff mosaic map murals (1957) on east/west sides.',
      'NEW YORK POLICE DEPT channel letters, NYPD blade signs, blue ' +
        'canopy fascia; renovated 2018.',
    ],
    ownFile: true,
  },
  '1024686': {
    name: '3 Times Square (Thomson Reuters Building)',
    tenants: [
      'Thomson Reuters (New York offices; co-owner with Rudin)',
      'Touro University (consolidated campus, leased 2022)',
      'Spectrum Reach (Charter Communications)',
      'Anchin, Block & Anchin',
      'Kilpatrick Townsend & Stockton (as of Apr 2026)',
      'AT&T retail (renewed Oct 2026)',
    ],
    formerTenants: ['Reuters North American HQ (original anchor, 2001)'],
    tenantSource:
      'Wikipedia "3 Times Square"; The Real Deal / NY Post Aug 2026 (JAMS lease, ' +
      'moving in Q4 2027 — not yet a tenant); CityBiz Oct 2026 AT&T renewal. ' +
      'Accessed 2026-12-15.',
    features: [
      'Spire above the roof (659 ft to spire vs 488 ft recorded roof ' +
        'height in source data) — not modelled in v1.',
      'Large signage/news zipper at the base facing Times Square.',
    ],
    ownFile: true,
  },
  '1085682': {
    name: '4 Times Square (One Five One)',
    alsoKnownAs: '1472 Broadway / 151 West 42nd Street; formerly Condé Nast Building',
    tenants: [
      'Nasdaq (global HQ + MarketSite)',
      'TikTok',
      'BMO Capital Markets',
      'Venable LLP (as of Aug 2025)',
      'H&M (retail)',
    ],
    formerTenants: [
      'Condé Nast (until 2014)',
      'Skadden Arps (until 2020)',
    ],
    tenantSource:
      'Wikipedia "4 Times Square"; Reuters Aug 2025 ($1.3B loan; TikTok + Nasdaq ' +
      'tenants, Condé Nast until 2014, Skadden until 2020). Accessed 2026-12-15.',
    features: [
      'Cylindrical Nasdaq MarketSite tower with curved LED sign at the NW ' +
        'corner of the base — signature element to model when refining.',
      'Antenna/spire to 1,118 ft, well above the 737 ft recorded roof ' +
        'height — not modelled in v1.',
    ],
    ownFile: true,
  },
  '1024656': {
    name: '5 Times Square',
    alsoKnownAs: '592 Seventh Avenue',
    tenants: [
      'Roku (240,000 sq ft, top eight floors; remaining through the residential conversion, Jan 2026)',
    ],
    formerTenants: [
      'EY (Ernst & Young) headquarters (2002–2022; moved to 1 Manhattan West)',
      'Red Lobster flagship (closed 14 June 2026)',
    ],
    tenantSource:
      'Wikipedia "5 Times Square"; New York YIMBY Jan 2026 (conversion to ' +
      '~1,250 apartments, Roku remaining); Empire State Development Feb 2025 ' +
      'report listed Convene + Miniso, not re-verified for Dec 2026, so they ' +
      'are not recorded as current tenants. Accessed 2026-12-15.',
    features: [
      'Office-to-residential conversion under way since 2025/2026; ' +
        'retail base retained. Sloped/setback crown.',
    ],
    ownFile: true,
  },
  '1086069': {
    name: '7 Times Square (Times Square Tower)',
    alsoKnownAs: '1459 Broadway (PLUTO address)',
    tenants: [
      'KnitWell Group (Ann Taylor/LOFT parent; 20-year lease from 2025)',
      'Snowflake (signed 2026)',
      'GSI Exim America',
      'Friedman Kaplan (law firm)',
      'Norris McLaughlin (as of July 2026)',
      'Ann Taylor Loft (retail base)',
    ],
    formerTenants: ['Arthur Andersen (original signed anchor, never occupied)'],
    tenantSource:
      'Commercial Observer Jan 2025 (KnitWell) and July 2026 (tenant roster, ' +
      'Snowflake signing); Wikipedia "Times Square Tower". Accessed 2026-12-15.',
    features: [
      'Full-block tower between Broadway/7th Ave and 41st/42nd St with ' +
        'large sign bands at the base; setbacks above.',
    ],
    ownFile: true,
  },
  '1022573': {
    name: '8 Times Square',
    alsoKnownAs: '1460 Broadway',
    tenants: [
      'WeWork (office, lease to 2034 as renegotiated)',
      'Foot Locker (retail, lease to 2032)',
    ],
    formerTenants: ['Skadden Arps (former office tenant)'],
    tenantSource:
      'KBRA CMBS surveillance, late 2026 (WeWork + Foot Locker, 100% occupied ' +
      'mid-2026). Accessed 2026-12-15.',
    features: [
      'Four digital LED signs on the Broadway/41st St facades.',
    ],
    ownFile: true,
  },

  // -- Transport / outside-ring landmarks ------------------------------------
  '1083268': {
    name: 'Port Authority Bus Terminal',
    alsoKnownAs: '625 Eighth Avenue (PLUTO address 641 8th Avenue)',
    tenants: [
      'Port Authority of New York and New Jersey (owner/operator)',
      'NJ Transit (largest bus operator)',
      'Greyhound / FlixBus, Peter Pan, Trailways and other intercity operators',
    ],
    formerTenants: [],
    tenantSource:
      'Wikipedia "Port Authority Bus Terminal"; Commercial Observer Apr 2025 ' +
      '(retail leasing). Accessed 2026-12-15.',
    features: [
      'Two wings (South 1950, North 1979) spanning W 40th–42nd St west of ' +
        '8th Ave; its footprint already seals the W 41st St exit of the ' +
        'closed grid, so no gap-filler was placed there.',
      'Replacement terminal under construction in phases into the 2030s; ' +
        'footprint will change.',
    ],
    ownFile: true,
  },

  // -- Theatre name corrections (dataset names are stale) -------------------
  '1085736': {
    name: 'Lyric Theatre',
    tenants: [
      'ATG Entertainment (operator)',
      'Harry Potter and the Cursed Child (resident production since 2018)',
    ],
    formerTenants: [],
    tenantSource:
      'Wikipedia "Lyric Theatre (New York City, 1998)"; Playbill venue page. ' +
      'Renamed from Hilton Theatre (dataset name) in 2014. Accessed 2026-12-15.',
    features: [
      'One of two footprint parts on this lot (see also BIN 1024691); ' +
        'retains historic Lyric/Apollo facades on 43rd/42nd St.',
    ],
    ownFile: true,
  },
  '1024691': {
    name: 'Lyric Theatre (second footprint part)',
    tenants: ['ATG Entertainment (operator)'],
    formerTenants: [],
    tenantSource:
      'Same lot (BBL 1010140039) as BIN 1085736. Accessed 2026-12-15.',
    features: ['Second footprint part of the Lyric Theatre lot.'],
    ownFile: true,
  },
  '1024716': {
    name: 'Bernard B. Jacobs Theatre',
    tenants: [
      'Shubert Organization (owner/operator)',
      'The Outsiders (resident production, Playbill 2026-12-15)',
    ],
    formerTenants: [],
    tenantSource:
      'Wikipedia "Bernard B. Jacobs Theatre" (renamed from Royale Theatre, ' +
      'the dataset name, in 2005). Accessed 2026-12-15.',
    features: ['Spanish-style 1927 Chanin theatre; marquee on W 45th St.'],
    ownFile: true,
  },
  '1024747': {
    name: 'Lena Horne Theatre',
    tenants: [
      'Nederlander Organization (owner/operator)',
      'SIX: The Musical (resident production since 2020)',
    ],
    formerTenants: [],
    tenantSource:
      'Wikipedia "Lena Horne Theatre" (renamed from Brooks Atkinson Theatre, ' +
      'the dataset name, in Nov 2022); Playbill. Accessed 2026-12-15.',
    features: ['First Broadway theatre named for a Black woman (2022).'],
    ownFile: true,
  },
  '1024753': {
    name: 'Samuel J. Friedman Theatre',
    tenants: ['Manhattan Theatre Club (owner/operator)'],
    formerTenants: [],
    tenantSource:
      'Wikipedia "Samuel J. Friedman Theatre" (renamed from Biltmore Theatre, ' +
      'the dataset name, in 2008). Accessed 2026-12-15.',
    features: ['650-seat nonprofit Broadway house, renovated 2003/2021.'],
    ownFile: true,
  },

  // -- Hotels (verified operator/brand) --------------------------------------
  '1024757': {
    name: 'Renaissance New York Times Square Hotel',
    alsoKnownAs: 'Two Times Square / 714 Seventh Avenue',
    tenants: ['Marriott International (Renaissance Hotels)'],
    formerTenants: [],
    tenantSource:
      'Official Marriott hotel page (Two Times Square, 714 Seventh Avenue). ' +
      'Accessed 2026-12-15.',
    features: ['Terrace/balcony rooms overlooking the bowtie; large sign base.'],
    ownFile: true,
  },
  '1024742': {
    name: 'W New York – Times Square',
    alsoKnownAs: '1567 Broadway',
    tenants: ['Marriott International (W Hotels)'],
    formerTenants: [],
    tenantSource: 'Official Marriott hotel page. Accessed 2026-12-15.',
    features: ['Slab tower over a sign-covered Broadway base.'],
    ownFile: true,
  },
  '1024665': {
    name: 'Hilton New York Times Square',
    alsoKnownAs: '234 West 42nd Street',
    tenants: ['Hilton (hotel operator)'],
    formerTenants: [],
    tenantSource: 'Official Hilton hotel page. Accessed 2026-12-15.',
    features: ['Sky lobby part-way up; narrow 42nd St entrance between theatres.'],
    ownFile: true,
  },
  '1024711': {
    name: 'Row NYC Hotel',
    alsoKnownAs: '700 Eighth Avenue',
    tenants: ['Highgate (hotel operator; reopened to guests May 2026)'],
    formerTenants: ['Milford Plaza Hotel (dataset name; renamed Row NYC in 2014)'],
    tenantSource:
      'Official rownyc.com; Wikipedia "Row NYC Hotel". Accessed 2026-12-15.',
    features: ['Full 8th Ave blockfront, 44th–45th St; adjoins seven theatres.'],
    ownFile: true,
  },

  // -- Broadway theatres: operator + resident production ---------------------
  // Productions are as listed by Playbill, updated 2026-12-15; "dark" means
  // Playbill listed the house empty that day. Operators via Playbill theatre
  // directory / Wikipedia list of Broadway theatres, accessed 2026-12-15.
  '1024660': {
    name: 'New Amsterdam Theatre',
    tenants: ['Disney Theatrical Group (operator)', 'Aladdin (resident production)'],
    formerTenants: [],
    tenantSource: 'Playbill theatre directory + current productions, 2026-12-15.',
    features: ['1903 Beaux-Arts/Art Nouveau landmark; narrow 42nd St office wing, auditorium extends to 41st St.'],
    ownFile: true,
  },
  '1087882': {
    name: 'Todd Haimes Theatre',
    alsoKnownAs: '227 West 42nd Street',
    tenants: ['Roundabout Theatre Company (operator; house dark Dec 2026)'],
    formerTenants: ['Selwyn Theatre (dataset name, 1918–2000)', 'American Airlines Theatre (2000–2024)'],
    tenantSource: 'Playbill, 2026-12-15; Wikipedia "Todd Haimes Theatre".',
    features: ['Entrance/lobby on 42nd St, auditorium toward 43rd St.'],
    ownFile: true,
  },
  '1024651': {
    name: 'Nederlander Theatre',
    tenants: ['Nederlander Organization (owner/operator)', 'Schmigadoon! (resident production)'],
    formerTenants: ['National / Billy Rose / Trafalgar theatres (former names)'],
    tenantSource: 'Playbill, 2026-12-15.',
    features: ['1921 house; southernmost Broadway theatre, just outside the core grid on W 41st St.'],
    ownFile: true,
  },
  '1022630': {
    name: 'Belasco Theatre',
    tenants: ['Shubert Organization (owner/operator)', 'Maybe Happy Ending (resident production)'],
    formerTenants: ['Stuyvesant Theatre (original name, 1907–1910)'],
    tenantSource: 'Playbill, 2026-12-15.',
    features: ['1907 house east of Broadway, between 6th and 7th Aves.'],
    ownFile: true,
  },
  '1080842': {
    name: 'Sam S. Shubert Theatre',
    tenants: ['Shubert Organization (owner/operator)', 'Galileo (resident production)'],
    formerTenants: [],
    tenantSource: 'Playbill, 2026-12-15. Dataset address 222 W 45th St; theatre entrance is 225 W 44th St.',
    features: ['Adjoins Shubert Alley between W 44th and 45th St.'],
    ownFile: true,
  },
  '1024713': {
    name: 'Broadhurst Theatre',
    tenants: ['Shubert Organization (owner/operator)', "It's a Wonderful Life: A Live Radio Play (resident production)"],
    formerTenants: [],
    tenantSource: 'Playbill, 2026-12-15.',
    features: ['1917 house in the Shubert 44th/45th St cluster.'],
    ownFile: true,
  },
  '1024712': {
    name: 'Majestic Theatre',
    tenants: ['Shubert Organization (owner/operator; house dark Dec 2026)'],
    formerTenants: ['The Phantom of the Opera (1988–2023, longest-running Broadway production)'],
    tenantSource: 'Playbill, 2026-12-15.',
    features: ['1927 Chanin complex with Jacobs + Golden theatres and Row NYC hotel.'],
    ownFile: true,
  },
  '1024708': {
    name: 'Hayes Theater',
    tenants: ['Second Stage Theater (owner/operator)', 'The Fantasticks (resident production)'],
    formerTenants: ['Little Theatre / Helen Hayes Theatre (dataset name)'],
    tenantSource: 'Playbill, 2026-12-15.',
    features: ['1912 house; one of Broadway’s smallest (~600 seats).'],
    ownFile: true,
  },
  '1024709': {
    name: 'St. James Theatre',
    tenants: ['ATG Entertainment (operator; no current production Dec 2026)'],
    formerTenants: ['Erlanger’s Theatre (original name, 1927–1932)'],
    tenantSource: 'Playbill, 2026-12-15 (Dolly announced to open 2027-01-19, not yet resident).',
    features: ['Large musical house across from the Hayes Theater.'],
    ownFile: true,
  },
  '1080841': {
    name: 'Booth Theatre',
    tenants: ['Shubert Organization (owner/operator)', 'Downstate (resident production)'],
    formerTenants: [],
    tenantSource: 'Playbill, 2026-12-15.',
    features: ['1913 intimate house (~770 seats) next to the Schoenfeld.'],
    ownFile: true,
  },
  '1024715': {
    name: 'Gerald Schoenfeld Theatre',
    tenants: ['Shubert Organization (owner/operator)', 'Buena Vista Social Club (resident production)'],
    formerTenants: ['Plymouth Theatre (1917–2005)'],
    tenantSource: 'Playbill, 2026-12-15.',
    features: ['Renamed 2005 for Shubert chairman Gerald Schoenfeld.'],
    ownFile: true,
  },
  '1024726': {
    name: 'Music Box Theatre',
    tenants: ['Shubert Organization (owner/operator)', 'Inter Alia (resident production)'],
    formerTenants: [],
    tenantSource: 'Playbill, 2026-12-15.',
    features: ['1921 house built for Irving Berlin and Sam H. Harris.'],
    ownFile: true,
  },
  '1024725': {
    name: 'Imperial Theatre',
    tenants: ['Shubert Organization (owner/operator)', '860 (resident production)'],
    formerTenants: [],
    tenantSource: 'Playbill, 2026-12-15; matched by address 249 W 45th St (dataset name blank).',
    features: ['1923 large musical house; former long runs include Les Misérables.'],
    ownFile: true,
  },
  '1024717': {
    name: 'John Golden Theatre',
    tenants: ['Shubert Organization (owner/operator)', 'Operation Mincemeat (resident production)'],
    formerTenants: ['Masque Theatre (original name, 1927)'],
    tenantSource: 'Playbill, 2026-12-15.',
    features: ['1927 Chanin complex; small stage, ~800 seats.'],
    ownFile: true,
  },
  '1024739': {
    name: 'Lunt-Fontanne Theatre',
    tenants: ['Nederlander Organization (owner/operator)', 'Blue Man Group: A New Holiday Surprise (resident production)'],
    formerTenants: ['Globe Theatre (1910–1958)'],
    tenantSource: 'Playbill, 2026-12-15.',
    features: ['Renamed 1958 for Alfred Lunt and Lynn Fontanne.'],
    ownFile: true,
  },
  '1024728': {
    name: 'Richard Rodgers Theatre',
    tenants: ['Nederlander Organization (owner/operator)', 'Hamilton (resident production)'],
    formerTenants: ['46th Street Theatre (original name, 1925)'],
    tenantSource: 'Playbill, 2026-12-15; matched by address 226 W 46th St (dataset name blank).',
    features: ['Renamed 1990 for composer Richard Rodgers; Hamilton’s Broadway home.'],
    ownFile: true,
  },
  '1024755': {
    name: 'Ethel Barrymore Theatre',
    tenants: ['Shubert Organization (owner/operator)', 'Here There Are Blueberries (resident production)'],
    formerTenants: [],
    tenantSource: 'Playbill, 2026-12-15.',
    features: ['1928 house built for Ethel Barrymore.'],
    ownFile: true,
  },
  '1024762': {
    name: 'Longacre Theatre',
    tenants: ['Shubert Organization (owner/operator; house dark Dec 2026)'],
    formerTenants: [],
    tenantSource: 'Playbill, 2026-12-15.',
    features: ['1913 house named for Longacre Square, Times Square’s former name.'],
    ownFile: true,
  },
  '1076172': {
    name: 'Hudson Theatre',
    tenants: ['ATG Entertainment (operator)'],
    formerTenants: [],
    tenantSource: 'Wikipedia "Hudson Theatre"; reopened as Broadway venue 2017 within Millennium Times Square complex. Accessed 2026-12-15.',
    features: ['1903 theatre incorporated between the Millennium hotel towers on W 44th St.'],
    ownFile: true,
  },

  // -- More hotels (verified operator/brand) ---------------------------------
  '1089796': {
    name: 'Hyatt Centric Times Square New York',
    alsoKnownAs: '135 West 45th Street',
    tenants: ['Hyatt Hotels (Hyatt Centric brand)'],
    formerTenants: ['Hyatt Times Square (2013–2016, before Centric conversion)'],
    tenantSource: 'Hyatt newsroom/official hotel page. Accessed 2026-12-15.',
    features: ['54-storey slab tower; Bar 54 rooftop bar. Small footprint, very tall.'],
    ownFile: true,
  },
  '1076195': {
    name: 'Hyatt Regency Times Square',
    alsoKnownAs: '1605 Broadway (PLUTO address 1601 Broadway)',
    tenants: ['Hyatt Regency brand; managed by Highgate (reopened 15 July 2025)'],
    formerTenants: ['Crowne Plaza Times Square Manhattan (dataset name "Crown Plaza Hotel" is stale)'],
    tenantSource: 'Hyatt newsroom (reopening 2025-07-15); Wikipedia "Hyatt Regency Times Square". Accessed 2026-12-15.',
    features: ['795-room hotel just outside the core grid, 48th–49th St; glass atrium lobby.'],
    ownFile: true,
  },
  '1076192': {
    name: 'Hotel Edison',
    alsoKnownAs: '228 West 47th Street (PLUTO address 219 West 46th Street)',
    tenants: ['Triumph Hotels (operator)'],
    formerTenants: [],
    tenantSource: 'Wikipedia "Hotel Edison". Accessed 2026-12-15.',
    features: ['1931 Art Deco hotel; Thomas Edison remotely switched on its lights at opening.'],
    ownFile: true,
  },
  '1024737': {
    name: 'Paramount Hotel',
    alsoKnownAs: '235 West 46th Street',
    tenants: ['Generator (operator since 2022); owned by RFR'],
    formerTenants: ['Century-Paramount (former name)'],
    tenantSource: 'Wikipedia "Paramount Hotel". Accessed 2026-12-15.',
    features: ['1928 Thomas Lamb French Renaissance landmark; Schrager/Starck boutique-hotel redesign 1988–90.'],
    ownFile: true,
  },
  '1085016': {
    name: 'Millennium Times Square New York',
    alsoKnownAs: '133–145 West 44th Street (PLUTO address 153 West 44th Street)',
    tenants: ['Millennium & Copthorne Hotels (brand); Highgate reported as manager'],
    formerTenants: ['Hotel Macklowe / Millennium Broadway (former names)', 'DoubleTree affiliation (2019–2021)'],
    tenantSource: 'Wikipedia "Millennium Broadway". Accessed 2026-12-15.',
    features: ['Twin towers flanking/incorporating the Hudson Theatre (BIN 1076172); dataset spelling "Millenium" corrected.'],
    ownFile: true,
  },
};
