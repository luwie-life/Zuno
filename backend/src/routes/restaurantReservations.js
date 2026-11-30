
import { Router } from 'express';
import { RestaurantReservation } from '../models/index.js';
import { asyncH, bad, notFound } from '../lib/errors.js';
import { parse, z, pageParams } from '../lib/validate.js';
import {
  requireAuth,
  requireBusiness,
  requireFeature,
  requireModule,
} from '../middleware/auth.js';
import { newReference } from '../lib/tokens.js';
import { audit } from '../services/audit.js';

const r = Router();

r.use(
  requireAuth,
  requireBusiness(null),
  requireModule('menu'),
  requireFeature('bookings'),
);

r.get('/', requireBusiness('menu.read'), asyncH(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const filter = { business: req.business._id };

  const statuses = [
    'pending',
    'confirmed',
    'declined',
    'cancelled',
    'completed',
    'no_show',
  ];

  if (statuses.includes(req.query.status)) {
    filter.status = req.query.status;
  }

  if (req.query.date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date))) {
      throw bad('Date must use YYYY-MM-DD format.');
    }

    filter.localDate = String(req.query.date);
  }

  const [items, total] = await Promise.all([
    RestaurantReservation.find(filter)
      .sort({ localDate: 1, startTime: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    RestaurantReservation.countDocuments(filter),
  ]);

  res.json({ items, total, page, limit });
}));

r.get('/:id', requireBusiness('menu.read'), asyncH(async (req, res) => {
  const reservation = await RestaurantReservation.findOne({
    _id: req.params.id,
    business: req.business._id,
  });

  if (!reservation) throw notFound('Reservation not found.');

  res.json({ reservation });
}));

r.patch('/:id', requireBusiness('menu.write'), asyncH(async (req, res) => {
  const body = parse(z.object({
    status: z.enum([
      'confirmed',
      'declined',
      'cancelled',
      'completed',
      'no_show',
    ]),
    note: z.string().trim().max(500).optional(),
  }), req.body);

  const reservation = await RestaurantReservation.findOne({
    _id: req.params.id,
    business: req.business._id,
  });

  if (!reservation) throw notFound('Reservation not found.');

  const allowedTransitions = {
    pending: ['confirmed', 'declined', 'cancelled'],
    confirmed: ['cancelled', 'completed', 'no_show'],
    declined: [],
    cancelled: [],
    completed: [],
    no_show: [],
  };

  if (!allowedTransitions[reservation.status]?.includes(body.status)) {
    throw bad(`A reservation cannot move from ${reservation.status} to ${body.status}.`);
  }

  reservation.status = body.status;
  reservation.history.push({
    actor: req.user._id,
    action: body.status,
    note: body.note || '',
  });

  await reservation.save();

  await audit({
    req,
    action: `restaurant_reservation.${body.status}`,
    business: req.business._id,
    targetType: 'RestaurantReservation',
    targetId: reservation._id,
  });

  res.json({ reservation });
}));

export default r;
