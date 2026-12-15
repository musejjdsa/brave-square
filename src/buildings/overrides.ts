/**
 * Curated building metadata overrides — HAND-MAINTAINED, do not regenerate.
 *
 * scripts/fetch-building-data.ts merges these into the generated building
 * files (by BIN), so names, tenants and refinement notes survive
 * `npm run data:buildings`. Tenant names are only recorded where verified
 * against a checked source; `tenantSource` says which source and as of when.
 * Former tenants are kept separate and always labelled former.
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

/** Keyed by BIN (string). Filled in from researched sources; see git history. */
export const BUILDING_OVERRIDES: Readonly<Record<string, BuildingOverride>> = {};
