import type {Equipment} from './types.ts';
import type {OwnerObservedT11} from './owner-observed-t11.ts';
// Public source stays empty. Only the owner-private build overlay can substitute evidence rows.
// Never commit observation records, screenshots, item IDs or numerical values.
export const OWNER_OBSERVED_T11:readonly OwnerObservedT11[]=[];

// Owner-only local catalog extensions. No inferred official game ID or drop source.
export const OWNER_OBSERVED_LOCAL_ITEMS:readonly Equipment[]=[];
