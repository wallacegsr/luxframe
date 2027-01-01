import { css, html, svg } from 'lit';
import type { HassEntity } from '../types';

// People, in frames on the wall: lit and in color at home, and dim when
// they're out. Someone with no picture is drawn, each of them different.

const HAIR = ['#4f2329', '#914f13', '#33272f', '#c98a3c', '#6f6053'];
const CLOTHES = ['#cb623c', '#407257', '#5a8cad', '#e8a94a', '#7c87c7'];
const SKIN = ['#e0a277', '#c98458', '#f0c29c', '#a5683f'];

const face = (i: number) => {
  const long = i % 2 === 1;
  return html`<svg viewBox="0 0 40 48" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${svg`
    <rect width="40" height="48" fill="#fbe3ae" />
    ${long ? svg`<path fill=${HAIR[i % 5]} d="M9 21a11 11.5 0 0 1 22 0V34H9z" />` : ''}
    <path fill=${CLOTHES[i % 5]} d="M3 48V46A12 11 0 0 1 15 35H25A12 11 0 0 1 37 46V48z" />
    <rect x="16.5" y="27" width="7" height="10" rx="3.5" fill=${SKIN[i % 4]} />
    <ellipse cx="20" cy="22" rx="8.5" ry="9.5" fill=${SKIN[i % 4]} />
    <path fill=${HAIR[i % 5]} d=${long ? 'M10.5 23Q10 10 20 10T29.5 23Q28 16 20 15.5T10.5 23z' : 'M11 20Q10 9.5 20.5 10T29 20Q27 15.5 22 15.5T11 20z'} />`}</svg>`;
};

/** Someone's portrait: their picture, or number `i` of the drawn ones. */
export function portrait(p: HassEntity, i: number) {
  const picture: string | undefined = p.attributes.entity_picture;
  return html`<span class="frame ${p.state === 'home' ? 'home' : ''}">${picture ? html`<img src=${picture} alt="" />` : face(i)}</span>`;
}

export const portraitStyles = css`
  .portraits {
    display: flex;
    justify-content: space-evenly;
    gap: 14px;
    height: 100%;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .portraits .person {
    container-type: inline-size;
    flex: 1 1 0;
    max-width: 260px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0;
    min-width: 0;
    height: 100%;
    padding: 0;
    color: inherit;
    font-family: inherit;
    background: none;
    border-radius: 4px;
  }

  .frame {
    flex: 0 1 auto;
    display: block;
    box-sizing: border-box;
    min-height: 0;
    max-height: 100%;
    aspect-ratio: 5 / 6;
    overflow: hidden;
    border: 5px solid color-mix(in srgb, var(--pale), var(--night) var(--dim));
    border-radius: 4px;
    box-shadow: 4px 4px 0 color-mix(in srgb, var(--deep) 30%, transparent);
  }

  /* As wide as there is for each, and lower where there isn't the height. */
  .person .frame {
    flex: 0 1 114cqw;
  }

  .frame > * {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: grayscale(0.75) brightness(0.78);
    opacity: 0.75;
    transition:
      filter 0.6s ease,
      opacity 0.6s ease;
  }

  .frame.home > * {
    filter: none;
    opacity: 1;
  }

  @container style(--lf-appearance: dark) {
    .frame > * {
      filter: grayscale(0.75) brightness(0.4);
    }

    .frame.home > * {
      filter: brightness(0.88);
    }
  }

  .portraits :is(.first, .where) {
    flex: none;
  }

  .portraits .first {
    margin-top: 7px;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.2;
  }

  .portraits .where {
    font-size: 13px;
    line-height: 1.25;
  }

  .low .portraits .where {
    display: none;
  }
`;
