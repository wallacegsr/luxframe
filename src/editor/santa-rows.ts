import { html } from 'lit';
import { labeled, msg, t } from '../i18n';
import type { SantaOptions } from '../types';
import { selectRow, switchRow } from './rows';

const VIEWS: Array<{ value: NonNullable<SantaOptions['view']>; label: string }> = [
  { value: 'follow', label: msg('Follow Santa') },
  { value: 'world', label: msg('Whole world') },
  { value: 'village', label: msg('Santa’s Village') },
];

/** A Santa page's or tile's settings. */
export function santaRows(santa: SantaOptions, set: (changes: SantaOptions) => void) {
  return html`<div class="group">
    ${selectRow(t('While he’s flying'), labeled(VIEWS), santa.view ?? 'follow', (v) =>
      set({ view: v === 'follow' ? undefined : (v as SantaOptions['view']) }))}
    ${switchRow(t('Preview'), !!santa.preview, (on) => set({ preview: on || undefined }),
      t('The whole flight in 25 minutes, over and over'))}
  </div>`;
}
