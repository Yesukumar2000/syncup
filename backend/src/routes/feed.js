import { Router } from 'express';
import mongoose from 'mongoose';
import { Feed } from '../models/Feed.js';
import { getRedis } from '../lib/redis.js';

const router = Router();

const CACHE_KEY = process.env.FEED_CACHE_KEY || 'feed:list:v1';
const CACHE_TTL = parseInt(process.env.FEED_CACHE_TTL || '60', 10);

async function invalidateFeedCache() {
  try {
    await getRedis().del(CACHE_KEY);
  } catch (err) {
    console.warn('[feed] cache invalidate failed:', err.message);
  }
}

router.get('/', async (req, res) => {
  const redis = getRedis();
  try {
    const cached = await redis.get(CACHE_KEY);
    if (cached) {
      res.set('X-Cache', 'HIT');
      return res.json(JSON.parse(cached));
    }
  } catch (err) {
    console.warn('[feed] cache read failed:', err.message);
  }

  try {
    const feeds = await Feed.find().sort({ createdAt: -1 }).limit(50).lean();
    const payload = { items: feeds, count: feeds.length };

    try {
      await redis.set(CACHE_KEY, JSON.stringify(payload), 'EX', CACHE_TTL);
    } catch (err) {
      console.warn('[feed] cache write failed:', err.message);
    }

    res.set('X-Cache', 'MISS');
    return res.json(payload);
  } catch (err) {
    console.error('[feed] GET failed:', err);
    return res.status(500).json({ error: 'Failed to load feed' });
  }
});

router.post('/', async (req, res) => {
  const { author, message } = req.body || {};

  if (!author || typeof author !== 'string' || !author.trim()) {
    return res.status(400).json({ error: 'author is required' });
  }
  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'message is required' });
  }
  if (message.length > 500) {
    return res.status(400).json({ error: 'message too long (max 500)' });
  }

  try {
    const feed = await Feed.create({ author: author.trim(), message: message.trim() });
    await invalidateFeedCache();

    const io = req.app.get('io');
    if (io) {
      io.emit('feed:new', feed.toObject());
    }

    return res.status(201).json(feed);
  } catch (err) {
    console.error('[feed] POST failed:', err);
    return res.status(500).json({ error: 'Failed to create feed' });
  }
});

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'invalid id' });
  }

  const { author, message } = req.body || {};
  const update = {};

  if (author !== undefined) {
    if (typeof author !== 'string' || !author.trim()) {
      return res.status(400).json({ error: 'author must be a non-empty string' });
    }
    if (author.length > 80) {
      return res.status(400).json({ error: 'author too long (max 80)' });
    }
    update.author = author.trim();
  }
  if (message !== undefined) {
    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'message must be a non-empty string' });
    }
    if (message.length > 500) {
      return res.status(400).json({ error: 'message too long (max 500)' });
    }
    update.message = message.trim();
  }
  if (Object.keys(update).length === 0) {
    return res.status(400).json({ error: 'no fields to update' });
  }

  try {
    const feed = await Feed.findByIdAndUpdate(id, update, { new: true, runValidators: true });
    if (!feed) return res.status(404).json({ error: 'not found' });

    await invalidateFeedCache();

    const io = req.app.get('io');
    if (io) io.emit('feed:updated', feed.toObject());

    return res.json(feed);
  } catch (err) {
    console.error('[feed] PUT failed:', err);
    return res.status(500).json({ error: 'Failed to update feed' });
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'invalid id' });
  }

  try {
    const feed = await Feed.findByIdAndDelete(id);
    if (!feed) return res.status(404).json({ error: 'not found' });

    await invalidateFeedCache();

    const io = req.app.get('io');
    if (io) io.emit('feed:deleted', { _id: feed._id });

    return res.status(204).end();
  } catch (err) {
    console.error('[feed] DELETE failed:', err);
    return res.status(500).json({ error: 'Failed to delete feed' });
  }
});

export default router;
