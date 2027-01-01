// The dot-matrix type Nothing's cards are lettered in: five dots across, seven
// high. Most of the letters are nothing-card's (https://github.com/messtt/nothing-card,
// src/tools/dot-matrix.js), under its license:
//
// MIT License
//
// Copyright (c) 2025 messtt
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

/** Each letter's seven rows, top to bottom; a 1 is a dot. */
const FONT: Record<string, string> = {
  ' ': '00 00 00 00 00 00 00',
  '0': '01110 10001 10011 10101 11001 10001 01110',
  '1': '00100 01100 00100 00100 00100 00100 01110',
  '2': '01110 10001 00001 00010 00100 01000 11111',
  '3': '11111 00010 00100 00010 00001 10001 01110',
  '4': '00010 00110 01010 10010 11111 00010 00010',
  '5': '11111 10000 11110 00001 00001 10001 01110',
  '6': '00110 01000 10000 11110 10001 10001 01110',
  '7': '11111 00001 00010 00100 01000 01000 01000',
  '8': '01110 10001 10001 01110 10001 10001 01110',
  '9': '01110 10001 10001 01111 00001 00010 01100',
  A: '01110 10001 10001 11111 10001 10001 10001',
  B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110',
  D: '11100 10010 10001 10001 10001 10010 11100',
  E: '11111 10000 10000 11110 10000 10000 11111',
  F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01111',
  H: '10001 10001 10001 11111 10001 10001 10001',
  I: '01110 00100 00100 00100 00100 00100 01110',
  J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001',
  L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001',
  N: '10001 11001 11001 10101 10011 10011 10001',
  O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101',
  R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 11011 10001',
  X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100',
  Z: '11111 00001 00010 00100 01000 10000 11111',
  '!': '1 1 1 1 1 0 1',
  '$': '00100 01111 10100 01110 00101 11110 00100',
  '%': '11001 11010 00010 00100 01000 01011 10011',
  '\'': '1 1 0 0 0 0 0',
  '(': '001 010 100 100 100 010 001',
  ')': '100 010 001 001 001 010 100',
  '+': '00000 00100 00100 11111 00100 00100 00000',
  ',': '0 0 0 0 0 1 1',
  '-': '00000 00000 00000 11111 00000 00000 00000',
  '.': '0 0 0 0 0 0 1',
  '/': '00001 00010 00010 00100 01000 01000 10000',
  ':': '0 1 1 0 1 1 0',
  '<': '00010 00100 01000 10000 01000 00100 00010',
  '>': '01000 00100 00010 00001 00010 00100 01000',
  '?': '01110 10001 00001 00010 00100 00000 00100',
  '_': '00000 00000 00000 00000 00000 00000 11111',
  '°': '01100 10010 10010 01100 00000 00000 00000',
  '€': '00111 01000 11110 01000 11110 01000 00111',
  // LuxFrame's own.
  '"': '101 101 000 000 000 000 000',
  '#': '01010 01010 11111 01010 11111 01010 01010',
  '&': '01100 10010 10100 01000 10101 10010 01101',
  '*': '00000 10101 01110 11111 01110 10101 00000',
  ';': '0 0 1 0 0 1 1',
  '=': '00000 00000 11111 00000 11111 00000 00000',
  '@': '01110 10001 10111 10101 10111 10000 01110',
  '[': '111 100 100 100 100 100 111',
  ']': '111 001 001 001 001 001 111',
  '|': '1 1 1 1 1 1 1',
  '¡': '1 0 1 1 1 1 1',
  '¿': '00100 00000 00100 01000 10000 10001 01110',
  '£': '00110 01001 01000 11100 01000 01000 11111',
  '·': '0 0 0 1 0 0 0',
  '…': '00000 00000 00000 00000 00000 00000 10101',
};

const SAME: Record<string, string> = { '’': "'", '‘': "'", '“': '"', '”': '"', '„': '"', '–': '-', '—': '-', '−': '-', '•': '·', '×': 'X', Æ: 'AE', Œ: 'OE', Ø: 'O', Đ: 'D', Ł: 'L', ẞ: 'SS' };

/** Words as the type has them: capitals, without accents. */
export const spell = (text: string): string =>
  text
    .replace(/[\s\u00a0\u202f\u2009]+/g, ' ')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^ -~]/gu, (c) => SAME[c] ?? c);

/** Whether it has every letter of them. */
export const spells = (text: string): boolean => [...spell(text)].every((c) => c in FONT);

const rowsOf = (letter: string): string[] => (FONT[letter] ?? FONT['?']).split(' ');
const wideOf = (letter: string): number => (FONT[letter] ?? FONT['?']).indexOf(' ');

/** How many dots across words already spelled are. */
export function across(spelled: string): number {
  let n = -1;
  for (const c of spelled) n += wideOf(c) + 1;
  return Math.max(0, n);
}

/** A drawing of ones and zeros as a path of dots, ten units to each, starting this many dots along. */
export function dotted(rows: string[], from = 0): string {
  let path = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === '1') path += `M${(from + x) * 10 + 5} ${y * 10 + 5}h.01`;
  });
  return path;
}

const drawn = new Map<string, [plain: string, marked: string]>();

/** The dots of words already spelled, those of the letters in `marks` by themselves. */
export function lettered(spelled: string, marks = ''): [plain: string, marked: string] {
  const key = `${marks}\n${spelled}`;
  let paths = drawn.get(key);
  if (!paths) {
    paths = ['', ''];
    let x = 0;
    for (const c of spelled) {
      paths[marks.includes(c) ? 1 : 0] += dotted(rowsOf(c), x);
      x += wideOf(c) + 1;
    }
    // Tiles are redrawn for every change in the house, but few of them say anything new.
    if (drawn.size > 400) drawn.clear();
    drawn.set(key, paths);
  }
  return paths;
}
