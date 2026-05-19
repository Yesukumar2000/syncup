import mongoose from 'mongoose';

export async function connectMongo(uri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  console.log('[mongo] connected');
  mongoose.connection.on('error', (err) => console.error('[mongo] error', err.message));
  mongoose.connection.on('disconnected', () => console.warn('[mongo] disconnected'));
}
