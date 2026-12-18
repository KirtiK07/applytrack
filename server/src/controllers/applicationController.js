import mongoose from 'mongoose';
import { Application, STATUSES } from '../models/Application.js';
import { ApiError } from '../utils/ApiError.js';

const SORTS = {
  newest: { appliedDate: -1, createdAt: -1 },
  oldest: { appliedDate: 1, createdAt: 1 },
  company: { company: 1 },
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Loads an application owned by the current user, or throws 404. */
async function findOwned(req) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw ApiError.notFound('Application not found');

  // Filtering by user means another user's id is indistinguishable from a missing one.
  const application = await Application.findOne({ _id: id, user: req.user._id });
  if (!application) throw ApiError.notFound('Application not found');
  return application;
}

export async function listApplications(req, res) {
  const { status, search, sort, page, limit } = req.validated.query;

  const filter = { user: req.user._id };
  if (status) filter.status = status;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ company: pattern }, { role: pattern }, { location: pattern }];
  }

  const [items, total] = await Promise.all([
    Application.find(filter)
      .sort(SORTS[sort])
      .collation({ locale: 'en', strength: 2 }) // case-insensitive ordering for sort=company
      .skip((page - 1) * limit)
      .limit(limit),
    Application.countDocuments(filter),
  ]);

  res.json({
    items,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  });
}

export async function getStats(req, res) {
  const rows = await Application.aggregate([
    { $match: { user: req.user._id } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const row of rows) byStatus[row._id] = row.count;
  const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0);

  res.json({ total, byStatus });
}

export async function createApplication(req, res) {
  const application = await Application.create({ ...req.validated.body, user: req.user._id });
  res.status(201).json(application);
}

export async function getApplication(req, res) {
  res.json(await findOwned(req));
}

export async function updateApplication(req, res) {
  const application = await findOwned(req);
  application.set(req.validated.body);
  await application.save();
  res.json(application);
}

export async function deleteApplication(req, res) {
  const application = await findOwned(req);
  await application.deleteOne();
  res.status(204).end();
}
