import { permit } from './guard';
import type { HomeAssistant } from './types';

/**
 * Asks Home Assistant to do something, and says whether it did. It never
 * throws: Home Assistant shows its own message when an action fails, and what
 * was drawn ahead of the answer is put back by whoever drew it. A device the
 * frame's PIN is for waits until that's been given, and isn't touched without.
 */
export async function act(
  hass: HomeAssistant | undefined,
  domain: string,
  service: string,
  data?: Record<string, unknown>,
): Promise<boolean> {
  if (!hass) return false;
  const asked = permit(hass, domain, data);
  if (asked && !(await asked)) return false;
  try {
    await hass.callService(domain, service, data);
    return true;
  } catch (err) {
    console.warn('LuxFrame: %s.%s failed.', domain, service, err);
    return false;
  }
}
