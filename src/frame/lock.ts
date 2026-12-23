import type { LuxFrameConfig } from '../types';

/** Added to a dashboard's address, this opens it with editing unlocked, whatever the config says. */
export const UNLOCK = 'luxframe-edit';

/** Read once: Home Assistant drops it from the address as you move around. */
const unlocked = new URLSearchParams(location.search).has(UNLOCK);

/**
 * Whether holding a page does nothing here: the dashboard's `lock_editing`.
 * It keeps passers-by from rearranging a wall tablet, and no more than that:
 * someone who can type an address can get past it. What a tablet may change
 * in Home Assistant is up to the user it's signed in as.
 */
export const editingLocked = (config: LuxFrameConfig, open = unlocked): boolean => config.lock_editing === true && !open;
