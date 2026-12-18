import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, setupDB, clearDB, teardownDB, registerUser } from './helpers.js';
import { User } from '../src/models/User.js';

describe('Auth API', () => {
  before(setupDB);
  after(teardownDB);
  beforeEach(clearDB);

  it('registers a user, hashes the password and returns a token', async () => {
    const { res } = await registerUser();

    assert.equal(res.status, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.user.email, 'test@example.com');
    assert.equal(res.body.user.password, undefined, 'password hash must not be returned');

    const stored = await User.findOne({ email: 'test@example.com' }).select('+password');
    assert.notEqual(stored.password, 'password123');
  });

  it('rejects invalid registration input with field-level details', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: '123' });

    assert.equal(res.status, 400);
    const fields = res.body.details.map((d) => d.field).sort();
    assert.deepEqual(fields, ['email', 'name', 'password']);
  });

  it('rejects duplicate emails (case-insensitive)', async () => {
    await registerUser();
    const { res } = await registerUser({ email: 'TEST@example.com' });
    assert.equal(res.status, 409);
  });

  it('logs in with correct credentials', async () => {
    await registerUser();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'password123' });

    assert.equal(res.status, 200);
    assert.ok(res.body.token);
  });

  it('ignores spaces around the email', async () => {
    const { res: registered } = await registerUser({ email: '  Test@example.com ' });
    assert.equal(registered.status, 201);
    assert.equal(registered.body.user.email, 'test@example.com');

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: ' test@example.com ', password: 'password123' });
    assert.equal(res.status, 200);
  });

  it('rejects a wrong password with a generic message', async () => {
    await registerUser();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'wrong-password' });

    assert.equal(res.status, 401);
    assert.equal(res.body.message, 'Invalid email or password');
  });

  it('returns the current user from /me and rejects bad tokens', async () => {
    const { token } = await registerUser();

    const ok = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    assert.equal(ok.status, 200);
    assert.equal(ok.body.user.name, 'Test User');

    const missing = await request(app).get('/api/auth/me');
    assert.equal(missing.status, 401);

    const bad = await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage');
    assert.equal(bad.status, 401);
  });

  it('returns 400 for malformed JSON and 404 for unknown routes', async () => {
    const malformed = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    assert.equal(malformed.status, 400);

    const unknown = await request(app).get('/api/nope');
    assert.equal(unknown.status, 404);
  });
});
