import { expect, it } from 'vitest';
import { coins } from './savings';

it('shows what was put in as silver, and what came on top as gold', () => {
  expect(coins([{ paid: 50, worth: 75 }, { paid: 100, worth: 200 }])).toEqual([{ silver: 6, gold: 2 }, { silver: 11, gold: 11 }]);
});

it('has fewer coins when some of it got lost, and no gold', () => {
  expect(coins([{ paid: 100, worth: 100 }, { paid: 200, worth: 100 }])).toEqual([{ silver: 11, gold: 0 }, { silver: 11, gold: 0 }]);
});
