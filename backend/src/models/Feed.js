import mongoose from 'mongoose';

const FeedSchema = new mongoose.Schema(
  {
    author: { type: String, required: true, trim: true, maxlength: 80 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

FeedSchema.index({ createdAt: -1 });

export const Feed = mongoose.model('Feed', FeedSchema);
