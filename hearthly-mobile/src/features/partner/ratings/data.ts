// Static dummy data for the Ratings screen (PAR-SUP-01).
import { at } from '../earnings/data';
import type { RatingsView } from './types';

const REVIEWS: RatingsView['reviews'] = [
  {
    id: 'rv-1',
    customer_name: 'अनीता शर्मा',
    stars: 5,
    at: at(1, 18, 0),
    comment: 'समय पर आए, पंखा अच्छे से लगाया और सफ़ाई भी की।',
  },
  {
    id: 'rv-2',
    customer_name: 'राजीव मेहता',
    stars: 5,
    at: at(3, 12, 0),
    comment: 'MCB की दिक्कत जल्दी ठीक कर दी। बहुत भरोसेमंद।',
  },
  {
    id: 'rv-3',
    customer_name: 'नेहा गुप्ता',
    stars: 4,
    at: at(8, 17, 0),
    comment: 'काम अच्छा था, बस 10 मिनट देर से पहुँचे।',
  },
];

export const ratings: RatingsView = {
  average: 4.8,
  count: 312,
  distribution: [0, 3, 9, 44, 256],
  tips_month_paise: 64000,
  tags: [
    { key: 'on_time', count: 142 },
    { key: 'clean_work', count: 118 },
    { key: 'good_behaviour', count: 76 },
  ],
  reviews: REVIEWS,
};

/** Fewer than 5 ratings: the average is hidden. */
export const fewRatings: RatingsView = {
  average: null,
  count: 2,
  distribution: [0, 0, 0, 1, 1],
  tips_month_paise: 0,
  tags: [],
  reviews: REVIEWS.slice(0, 2),
};

export const noRatings: RatingsView = {
  ...fewRatings,
  count: 0,
  distribution: [0, 0, 0, 0, 0],
  reviews: [],
};
