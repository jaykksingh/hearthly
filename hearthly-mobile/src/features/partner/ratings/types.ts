// Shapes for the ratings screen (PAR-SUP-01).
export type ReviewTagKey = 'on_time' | 'clean_work' | 'good_behaviour';

export type Review = {
  id: string;
  customer_name: string;
  stars: 1 | 2 | 3 | 4 | 5;
  at: string;
  comment: string;
};

export type RatingsView = {
  /** Null until the partner has 5 ratings. */
  average: number | null;
  count: number;
  /** Index 0 is 1 star, index 4 is 5 stars. */
  distribution: [number, number, number, number, number];
  tips_month_paise: number;
  tags: { key: ReviewTagKey; count: number }[];
  reviews: Review[];
};
