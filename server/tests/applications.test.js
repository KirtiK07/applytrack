import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, setupDB, clearDB, teardownDB, registerUser } from './helpers.js';
import { Application } from '../src/models/Application.js';

describe('Applications API', () => {
  let token;
  const auth = () => ({ Authorization: `Bearer ${token}` });
  const create = (body) => request(app).post('/api/applications').set(auth()).send(body);

  before(setupDB);
  after(teardownDB);
  beforeEach(async () => {
    await clearDB();
    ({ token } = await registerUser());
  });

  it('requires authentication', async () => {
    const res = await request(app).get('/api/applications');
    assert.equal(res.status, 401);
  });

  it('creates an application and persists it to MongoDB', async () => {
    const res = await create({ company: 'Frigga Cloud', role: 'SDE Intern', status: 'applied' });

    assert.equal(res.status, 201);
    assert.equal(res.body.company, 'Frigga Cloud');

    const inDb = await Application.findById(res.body._id);
    assert.equal(inDb.role, 'SDE Intern');
  });

  it('validates required fields, status enum and URL format', async () => {
    const res = await create({ company: '', status: 'ghosted', jobUrl: 'not a url' });

    assert.equal(res.status, 400);
    const fields = res.body.details.map((d) => d.field).sort();
    assert.deepEqual(fields, ['company', 'jobUrl', 'role', 'status']);
  });

  it('rejects job URLs that are not http(s)', async () => {
    const res = await create({ company: 'Acme', role: 'Intern', jobUrl: 'javascript:alert(1)' });
    assert.equal(res.status, 400);
    assert.equal(res.body.details[0].field, 'jobUrl');
  });

  it('lets the applied date be cleared, and keeps it when not sent', async () => {
    const { body: created } = await create({ company: 'Acme', role: 'Intern', appliedDate: '2026-01-01' });
    const patch = (body) => request(app).patch(`/api/applications/${created._id}`).set(auth()).send(body);

    assert.equal((await patch({ notes: 'hi' })).body.appliedDate, '2026-01-01T00:00:00.000Z');

    const cleared = await patch({ appliedDate: '' });
    assert.equal(cleared.status, 200);
    assert.equal(cleared.body.appliedDate, null);

    const invalid = await patch({ appliedDate: 'nonsense' });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.details[0].message, 'Enter a valid date');

    const blank = await create({ company: 'Globex', role: 'Intern', appliedDate: '' });
    assert.equal(blank.status, 201);
    assert.equal(blank.body.appliedDate, null);
  });

  it('lists with status filter, search, sorting and pagination', async () => {
    await create({ company: 'Acme', role: 'Backend Intern', status: 'applied', appliedDate: '2026-01-01' });
    await create({ company: 'Globex', role: 'Frontend Intern', status: 'interview', appliedDate: '2026-02-01' });
    await create({ company: 'Initech', role: 'Backend Dev', status: 'applied', appliedDate: '2026-03-01' });

    const byStatus = await request(app).get('/api/applications?status=applied').set(auth());
    assert.equal(byStatus.body.items.length, 2);

    const bySearch = await request(app).get('/api/applications?search=backend').set(auth());
    assert.deepEqual(bySearch.body.items.map((a) => a.company), ['Initech', 'Acme']);

    const oldest = await request(app).get('/api/applications?sort=oldest&limit=1&page=2').set(auth());
    assert.equal(oldest.body.items[0].company, 'Globex');
    assert.deepEqual(oldest.body.pagination, { page: 2, limit: 1, total: 3, pages: 3 });
  });

  it('sorts applications by company case-insensitively', async () => {
    await create({ company: 'Apple', role: 'Intern', status: 'applied', appliedDate: '2026-01-01' });
    await create({ company: 'zoo', role: 'Intern', status: 'applied', appliedDate: '2026-02-01' });
    await create({ company: 'Zoom', role: 'Intern', status: 'applied', appliedDate: '2026-03-01' });

    const res = await request(app).get('/api/applications?sort=company').set(auth());
    // Collation makes 'Apple' before 'zoo' before 'Zoom' (case-insensitive).
    assert.deepEqual(res.body.items.map((a) => a.company), ['Apple', 'zoo', 'Zoom']);

    const pag = await request(app).get('/api/applications?sort=company&limit=1&page=2').set(auth());
    assert.equal(pag.body.items[0].company, 'zoo');
  });

  it('treats regex characters in search as plain text', async () => {
    await create({ company: 'C++ Labs', role: 'Intern' });
    const res = await request(app).get('/api/applications?search=c%2B%2B').set(auth());
    assert.equal(res.status, 200);
    assert.equal(res.body.items.length, 1);
  });

  it('rejects invalid query parameters', async () => {
    const res = await request(app).get('/api/applications?status=unknown&limit=500').set(auth());
    assert.equal(res.status, 400);
  });

  it('updates and deletes an application', async () => {
    const { body: created } = await create({ company: 'Acme', role: 'Intern' });

    const updated = await request(app)
      .patch(`/api/applications/${created._id}`)
      .set(auth())
      .send({ status: 'offer', notes: 'Offer received!' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.status, 'offer');
    assert.equal(updated.body.company, 'Acme', 'untouched fields are preserved');

    const emptyPatch = await request(app).patch(`/api/applications/${created._id}`).set(auth()).send({});
    assert.equal(emptyPatch.status, 400);

    const deleted = await request(app).delete(`/api/applications/${created._id}`).set(auth());
    assert.equal(deleted.status, 204);
    assert.equal(await Application.countDocuments(), 0);
  });

  it('returns 404 for invalid or missing ids', async () => {
    const invalid = await request(app).get('/api/applications/123').set(auth());
    assert.equal(invalid.status, 404);

    const missing = await request(app).get('/api/applications/507f1f77bcf86cd799439011').set(auth());
    assert.equal(missing.status, 404);
  });

  it("prevents users from reading or changing each other's applications", async () => {
    const { body: mine } = await create({ company: 'Acme', role: 'Intern' });
    const { token: otherToken } = await registerUser({ email: 'other@example.com' });
    const other = { Authorization: `Bearer ${otherToken}` };

    assert.equal((await request(app).get(`/api/applications/${mine._id}`).set(other)).status, 404);
    assert.equal((await request(app).delete(`/api/applications/${mine._id}`).set(other)).status, 404);

    const list = await request(app).get('/api/applications').set(other);
    assert.equal(list.body.items.length, 0);
  });

  it('one user cannot PATCH another user application (returns 404, record unchanged)', async () => {
    const { body: mine } = await create({ company: 'Acme', role: 'Intern', status: 'applied' });
    const { token: otherToken } = await registerUser({ email: 'other@example.com' });
    const other = { Authorization: `Bearer ${otherToken}` };

    const res = await request(app)
      .patch(`/api/applications/${mine._id}`)
      .set(other)
      .send({ status: 'offer' });
    assert.equal(res.status, 404);

    // The original record should be unchanged.
    const unchanged = await Application.findById(mine._id);
    assert.equal(unchanged.company, 'Acme');
    assert.equal(unchanged.status, 'applied');
  });

  it('returns counts per status', async () => {
    await create({ company: 'A', role: 'R', status: 'applied' });
    await create({ company: 'B', role: 'R', status: 'applied' });
    await create({ company: 'C', role: 'R', status: 'offer' });

    const res = await request(app).get('/api/applications/stats').set(auth());
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 3);
    assert.deepEqual(res.body.byStatus, { wishlist: 0, applied: 2, interview: 0, offer: 1, rejected: 0 });
  });
});
