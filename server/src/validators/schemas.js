import { z } from 'zod';
import { STATUSES } from '../models/Application.js';

// Trim and lowercase before checking the format, so stray spaces aren't rejected.
const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email'));

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email,
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

// Only http(s): these are rendered as links, so schemes like javascript: must be rejected.
const optionalUrl = z
  .union([
    z.url({ protocol: /^https?$/, error: 'Enter a valid URL (including https://)' }),
    z.literal(''),
  ])
  .optional();

// A cleared date input sends '', stored as null ("not applied yet").
const optionalDate = z
  .union([z.literal('').transform(() => null), z.null(), z.coerce.date()], 'Enter a valid date')
  .optional();

export const createApplicationSchema = z.object({
  company: z.string().trim().min(1, 'Company is required').max(100),
  role: z.string().trim().min(1, 'Role is required').max(100),
  status: z.enum(STATUSES).optional(),
  location: z.string().trim().max(100).optional(),
  jobUrl: optionalUrl,
  salary: z.string().trim().max(50).optional(),
  appliedDate: optionalDate,
  notes: z.string().trim().max(2000).optional(),
});

// For PATCH every field is optional, but the body must not be empty.
export const updateApplicationSchema = createApplicationSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Provide at least one field to update');

export const listQuerySchema = z.object({
  status: z.enum(STATUSES).optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['newest', 'oldest', 'company']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
