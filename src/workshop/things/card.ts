/** The code on the card on the bench. It leads to the house, so it works for whoever points a phone at the screen. Row by row, dark is a one. `qr.test.ts` looks after it. */
const ROWS = '1fc3e7f 1047e41 175815d 174445d 175165d 105e741 1fd557f 0006b00 09533b4 0981558 04c9c14 0120fd7 04cee70 1404438 0368a0b 0492b7c 1efc5fd 001d31e 1fccb57 1043713 1755dfa 174e691 174a12a 105baaf 1fc7531';
export const HOUSE: boolean[][] = ROWS.split(' ').map((row, _, { length }) => [...parseInt(row, 16).toString(2).padStart(length, '0')].map((b) => b === '1'));
