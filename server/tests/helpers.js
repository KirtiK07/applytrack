import './env.js'; // keep first
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';

let mongo;

/** Starts an in-memory MongoDB so tests never touch a real database. */
export async function setupDB() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}

export async function clearDB() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

export async function teardownDB() {
  await mongoose.disconnect();
  await mongo?.stop();
}

export const app = createApp();

export async function registerUser(overrides = {}) {
  const body = { name: 'Test User', email: 'test@example.com', password: 'password123', ...overrides };
  const res = await request(app).post('/api/auth/register').send(body);
  return { token: res.body.token, user: res.body.user, res };
}
