export type Feed = {
  _id: string;
  author: string;
  message: string;
  createdAt: string;
  updatedAt?: string;
};

export type FeedListResponse = {
  items: Feed[];
  count: number;
};
