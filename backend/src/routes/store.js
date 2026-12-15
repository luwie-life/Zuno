
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  Business,
  Product,
  Category,
  Order,
  Payment,
  MerchantGateway,
  Service,
  Booking,
  MenuCategory,
  MenuItem,
  RestaurantReservation,
  RestaurantOrder,
} from '../models/index.js';
import PortfolioProject from '../models/PortfolioProject.js';
import { asyncH, notFound, bad } from '../lib/errors.js';
import {
  parse,
  z,
  objectId,
  phone,
  escapeRegex,
  pageParams,
} from '../lib/validate.js';
import { getAccess } from '../services/subscriptions.js';
import {
  createOnlineOrder,
  createCashOnDeliveryOrder,
} from '../services/orders.js';
import { verifyAndApply } from '../services/payments.js';
import { businessModulesFor } from '../lib/businessModules.js';
import { featureAllowed } from '../lib/subscriptionRules.js';
import {
  createBookingRequest,
  listAvailableTimes,
} from '../services/bookingOperations.js';
import { newReference } from '../lib/tokens.js';
import { createRestaurantOrder } from '../services/restaurantOrders.js';

const r = Router();

const checkoutLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many checkout attempts. Try again shortly.',
    },
  },
});

async function liveStore(slug) {
  const b = await Business.findOne({
    slug: String(slug).toLowerCase(),
  });

  if (!b || !b.storePublished || b.status !== 'active') {
    throw notFound('Store not found');
  }

  const modules = businessModulesFor(b.businessType);
  const hasCommerce = modules.includes('commerce');
  const hasServices = modules.includes('services');
  const hasMenu = modules.includes('menu');

  if (!hasCommerce && !hasServices && !hasMenu) {
    throw notFound('Store not found');
  }

  const { access, plan } = await getAccess(b._id);

  return {
    b,

    accepting:
      hasCommerce &&
      access &&
      featureAllowed(plan, 'online_store'),

    acceptingServices:
      hasServices &&
      access &&
      featureAllowed(plan, 'services') &&
      featureAllowed(plan, 'bookings'),

    acceptingMenu: hasMenu && access,

    acceptingReservations:
      hasMenu &&
      access &&
      featureAllowed(plan, 'bookings'),
  };
}

const publicBiz = (
  b,
  accepting,
  acceptingServices,
  acceptingMenu,
  acceptingReservations,
  paymentOptions
) => ({
  name: b.name,
  slug: b.slug,
  businessType: b.businessType,
  description: b.description,
  category: b.category,
  phone: b.phone,
  whatsapp: b.whatsapp,
  email: b.email,
  address: b.address,
  serviceArea: b.serviceArea,
  logoUrl: b.logoUrl,
  images: b.images,
  brandColor: b.brandColor,
  brandColors: b.brandColors,
  socialLinks: b.socialLinks,
  about: b.about,
  deliveryInfo: b.deliveryInfo,
  serviceInfo: b.serviceInfo,
  weeklyHours: b.weeklyHours,
  storePolicies: b.storePolicies,
  faqs: b.faqs,

  storefront: {
    templateId: b.storefront?.templateId || '',
    appearance: b.storefront?.appearance || {},
    config: b.storefront?.config || {},
    guided: b.storefront?.guided || {},
    status: b.storefront?.status || 'draft',
  },

  deliveryFee: b.deliveryFee,
  paymentOptions,
  timezone: b.timezone || 'Africa/Lagos',
  acceptingOrders: accepting,
  acceptingServices,
  acceptingMenu,
  acceptingReservations,
});

const publicProduct = (p) => ({
  id: p._id,
  name: p.name,
  description: p.description,
  images: p.images,
  price: p.price,
  sku: p.sku,
  category: p.category,
  inStock: !p.trackStock || p.stock - p.reserved > 0,
  available: p.trackStock
    ? Math.max(0, Math.min(p.stock - p.reserved, 99))
    : null,
});

const publicService = (service) => ({
  id: service._id,
  name: service.name,
  description: service.description,
  category: service.category,
  price: service.price ?? null,
  pricingDescription: service.pricingDescription || '',
  durationMinutes: service.durationMinutes,
  bookingRequirements: service.bookingRequirements,
});

function requireCommerce(accepting) {
  if (!accepting) {
    throw notFound('Product shopping is not available for this business.');
  }
}

// Public portfolio projects.
r.get('/:slug/portfolio', asyncH(async (req, res) => {
  const { b, acceptingServices } = await liveStore(req.params.slug);

  if (!acceptingServices) {
    throw notFound('Portfolio is not available for this business.');
  }

  const { page, limit, skip } = pageParams(req.query);

  const filter = {
    business: b._id,
    published: true,
  };

  const [projects, total] = await Promise.all([
    PortfolioProject.find(filter)
      .sort({ featured: -1, sortOrder: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select(
        'title slug summary description category coverImage galleryImages servicesProvided tags client projectDate externalUrl featured'
      )
      .lean(),

    PortfolioProject.countDocuments(filter),
  ]);

  res.json({
    items: projects.map((project) => ({
      id: project._id,
      ...project,
    })),
    total,
    page,
    limit,
  });
}));

// Public storefront information.
r.get('/:slug', asyncH(async (req, res) => {
  const {
    b,
    accepting,
    acceptingServices,
    acceptingMenu,
    acceptingReservations,
  } = await liveStore(req.params.slug);

  const paystackGateway = await MerchantGateway.exists({
  business: b._id,
  provider: 'paystack',
  enabled: true,
});

const paymentOptions = {
  paystack: Boolean(paystackGateway),
  cashOnDelivery: Boolean(
    b.storefrontPaymentOptions?.cashOnDelivery
  ),
};
  res.json({
business: publicBiz(
  b,
  accepting,
  acceptingServices,
  acceptingMenu,
  acceptingReservations,
  paymentOptions
),

    categories: accepting
      ? await Category.find({ business: b._id })
          .select('name')
          .sort('name')
      : [],
  });
}));

// Public restaurant menu.
r.get('/:slug/menu', asyncH(async (req, res) => {
  const { b } = await liveStore(req.params.slug);

if (b.businessType !== 'restaurant') {
  throw notFound('Restaurant order not found');
}

  const categories = await MenuCategory.find({
    business: b._id,
    published: true,
  })
    .sort({ sortOrder: 1, name: 1 })
    .select('name description sortOrder')
    .lean();

  const categoryIds = categories.map((category) => category._id);

  const items = categoryIds.length
    ? await MenuItem.find({
        business: b._id,
        category: { $in: categoryIds },
        published: true,
        available: true,
      })
        .sort({ sortOrder: 1, name: 1 })
        .select('category name description price imageUrl sortOrder')
        .lean()
    : [];

  const byCategory = new Map(
    categories.map((category) => [String(category._id), []])
  );

  for (const item of items) {
    byCategory.get(String(item.category))?.push(item);
  }

  res.json({
    categories: categories.map((category) => ({
      ...category,
      items: byCategory.get(String(category._id)) || [],
    })),
  });
}));


// Public restaurant food-order checkout.
r.post('/:slug/restaurant-orders', checkoutLimiter, asyncH(async (req, res) => {
  const { b, acceptingMenu } = await liveStore(req.params.slug);

  if (!acceptingMenu || b.businessType !== 'restaurant') {
    throw bad('Restaurant ordering is not available for this business.');
  }

  const body = parse(z.object({
    items: z.array(z.object({
      menuItemId: objectId,
      qty: z.number().int().min(1).max(99),
    })).min(1).max(50),

    fulfilmentMethod: z.enum(['delivery', 'pickup']),

    paymentMethod: z.enum([
      'paystack',
      'cash_on_delivery',
    ]),

    customer: z.object({
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().email().max(200),
      phone,

      address: z.object({
        line: z.string().trim().min(3).max(200),
        city: z.string().trim().min(2).max(80),
        state: z.string().trim().min(2).max(80),
      }).optional(),
    }),

    note: z.string().trim().max(500).optional(),
  }), req.body);

  if (
    body.fulfilmentMethod === 'delivery' &&
    !body.customer.address
  ) {
    throw bad('Please provide your delivery address.');
  }

  if (body.paymentMethod === 'paystack') {
    const connected = await MerchantGateway.exists({
      business: b._id,
      provider: 'paystack',
      enabled: true,
    });

    if (!connected) {
      throw bad('This restaurant has not connected Paystack. Choose cash on delivery if available.');
    }
  }

  const {
    order,
    authorizationUrl,
    paymentReference,
  } = await createRestaurantOrder(b, body);

  res.status(201).json({
    orderRef: order.reference,
    reference: paymentReference,
    authorizationUrl,
    total: order.total,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    fulfilmentMethod: order.fulfilmentMethod,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
  });
}));


// Public service listing.
r.get('/:slug/services', asyncH(async (req, res) => {
  const { b, acceptingServices } = await liveStore(req.params.slug);

  if (!acceptingServices) {
    throw notFound('Service bookings are not available for this business.');
  }

  const services = await Service.find({
    business: b._id,
    status: 'active',
    published: true,
    bookable: true,
  }).sort('name');

  res.json({
    items: services.map(publicService),
  });
}));

// Public service availability.
r.get('/:slug/services/:id/availability', asyncH(async (req, res) => {
  const { b, acceptingServices } = await liveStore(req.params.slug);

  if (!acceptingServices) {
    throw notFound('Service bookings are not available for this business.');
  }

  const service = await Service.findOne({
    _id: req.params.id,
    business: b._id,
    status: 'active',
    published: true,
    bookable: true,
  });

  if (!service) {
    throw notFound('Service not found');
  }

  const date = String(req.query.date || '');

  const times = await listAvailableTimes({
    business: b,
    service,
    date,
  });

  res.json({
    date,
    timezone: b.timezone || 'Africa/Lagos',
    times,
  });
}));

// Public service booking request.
r.post('/:slug/bookings', checkoutLimiter, asyncH(async (req, res) => {
  const { b, acceptingServices } = await liveStore(req.params.slug);

  if (!acceptingServices) {
    throw bad('This business is not accepting service booking requests.');
  }

  const body = parse(z.object({
    serviceId: objectId,
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),

    customer: z.object({
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().email().max(200),
      phone,
      note: z.string().max(1000).optional(),
    }),
  }), req.body);

  const booking = await createBookingRequest({
    businessId: b._id,
    serviceId: body.serviceId,
    date: body.date,
    time: body.startTime,
    customerInfo: body.customer,
    note: body.customer.note,
  });

  res.status(201).json({
    booking: {
      reference: booking.reference,
      status: booking.status,
      serviceName: booking.serviceName,
      date: booking.localDate,
      startTime: booking.startTime,
      timezone: booking.timezone,
    },
  });
}));

// Public restaurant table reservation request.
r.post('/:slug/reservations', checkoutLimiter, asyncH(async (req, res) => {
  const { b, acceptingReservations } = await liveStore(req.params.slug);

  if (!acceptingReservations) {
    throw bad(
      'This restaurant is not accepting table reservations right now.'
    );
  }

  const body = parse(z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),

    startTime: z.string().regex(
      /^(?:[01]\d|2[0-3]):[0-5]\d$/
    ),

    partySize: z.number().int().min(1).max(50),

    customer: z.object({
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().email().max(200),
      phone,
      note: z.string().trim().max(1000).optional(),
    }),
  }), req.body);

  // Reject impossible calendar dates such as 2026-02-31.
  const [year, month, day] = body.date.split('-').map(Number);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));

  if (
    parsedDate.getUTCFullYear() !== year ||
    parsedDate.getUTCMonth() !== month - 1 ||
    parsedDate.getUTCDate() !== day
  ) {
    throw bad('Please provide a valid reservation date.');
  }

  const timezone = b.timezone || 'Africa/Lagos';

  let localNow;

  try {
    localNow = Object.fromEntries(
      new Intl.DateTimeFormat('en', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
        .formatToParts(new Date())
        .map((part) => [part.type, part.value])
    );
  } catch {
    throw bad('The restaurant timezone is not configured correctly.');
  }

  const today = `${localNow.year}-${localNow.month}-${localNow.day}`;
  const currentTime = `${localNow.hour}:${localNow.minute}`;

  if (
    body.date < today ||
    (body.date === today && body.startTime <= currentTime)
  ) {
    throw bad('Please choose a future reservation date and time.');
  }

  const reservation = await RestaurantReservation.create({
    business: b._id,

    reference: newReference('RSV'),

    customerInfo: {
      name: body.customer.name,
      email: body.customer.email.toLowerCase(),
      phone: body.customer.phone,
      note: body.customer.note || '',
    },

    partySize: body.partySize,
    localDate: body.date,
    startTime: body.startTime,
    timezone,

    status: 'pending',
    source: 'storefront',

    history: [{
      action: 'requested',
      note: 'Reservation requested through the online storefront.',
    }],
  });

  res.status(201).json({
    reservation: {
      reference: reservation.reference,
      status: reservation.status,
      date: reservation.localDate,
      startTime: reservation.startTime,
      partySize: reservation.partySize,
      timezone: reservation.timezone,
    },
  });
}));

// Public service booking lookup.
r.post('/:slug/bookings/lookup', checkoutLimiter, asyncH(async (req, res) => {
  const { b, acceptingServices } = await liveStore(req.params.slug);

  if (!acceptingServices) {
    throw notFound('Booking not found');
  }

  const body = parse(z.object({
    reference: z.string().trim().min(8).max(32),
    email: z.string().trim().email().max(200),
  }), req.body);

  const booking = await Booking.findOne({
    business: b._id,
    reference: body.reference.toUpperCase(),
    'customerInfo.email': body.email.toLowerCase(),
  }).select('reference status serviceName localDate startTime timezone');

  if (!booking) {
    throw notFound('Booking not found');
  }

  res.json({ booking });
}));

// Public product listing.
r.get('/:slug/products', asyncH(async (req, res) => {
  const { b, accepting } = await liveStore(req.params.slug);

  requireCommerce(accepting);

  const { page, limit, skip } = pageParams(req.query);

  const f = {
    business: b._id,
    published: true,
    archived: false,
  };

  if (req.query.search) {
    f.name = new RegExp(
      escapeRegex(String(req.query.search).slice(0, 60)),
      'i'
    );
  }

  if (req.query.category && /^[a-f\d]{24}$/i.test(req.query.category)) {
    f.category = req.query.category;
  }

  const [items, total] = await Promise.all([
    Product.find(f).sort('-createdAt').skip(skip).limit(limit),
    Product.countDocuments(f),
  ]);

  res.json({
    items: items.map(publicProduct),
    total,
    page,
    limit,
  });
}));

// Public product detail.
r.get('/:slug/products/:id', asyncH(async (req, res) => {
  const { b, accepting } = await liveStore(req.params.slug);

  requireCommerce(accepting);

  const p = await Product.findOne({
    _id: req.params.id,
    business: b._id,
    published: true,
    archived: false,
  });

  if (!p) {
    throw notFound('Product not found');
  }

  res.json({
    product: publicProduct(p),
  });
}));

// Product checkout.
r.post('/:slug/checkout', checkoutLimiter, asyncH(async (req, res) => {
  const { b, accepting } = await liveStore(req.params.slug);

  if (!accepting) {
    throw bad('This store is not accepting orders right now.');
  }

  const body = parse(z.object({
    items: z.array(z.object({
      productId: objectId,
      qty: z.number().int().min(1).max(999),
    })).min(1).max(50),

    customer: z.object({
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().email(),
      phone,

      address: z.object({
        line: z.string().trim().min(3).max(200),
        city: z.string().trim().min(2).max(80),
        state: z.string().trim().min(2).max(80),
      }),
    }),

    note: z.string().max(500).optional(),

    // Default preserves compatibility with existing checkout clients.
    paymentMethod: z.enum([
      'paystack',
      'cash_on_delivery',
    ]).default('paystack'),
  }), req.body);

  if (body.paymentMethod === 'cash_on_delivery') {
    const { order } = await createCashOnDeliveryOrder(b, body);

    return res.status(201).json({
      orderRef: order.ref,
      reference: null,
      authorizationUrl: null,
      total: order.total,
      paymentMethod: 'cash_on_delivery',
      paymentStatus: 'pending',
    });
  }

  const { order, authorizationUrl, reference } =
    await createOnlineOrder(b, body);

  res.status(201).json({
    orderRef: order.ref,
    reference,
    authorizationUrl,
    total: order.total,
    paymentMethod: 'paystack',
    paymentStatus: order.paymentStatus,
  });
}));

// The server verifies Paystack. The browser's success state is never trusted.
r.get('/:slug/orders/verify', asyncH(async (req, res) => {
  const { b, accepting } = await liveStore(req.params.slug);

  requireCommerce(accepting);

  const reference = String(req.query.reference || '');

  const payment = await Payment.findOne({
    reference,
    purpose: 'storefront_order',
  });

  if (!payment || String(payment.business) !== String(b._id)) {
    throw notFound('Order not found');
  }

  const out = await verifyAndApply(reference, {
    expectedContext: 'merchant',
    gatewayId: payment.gateway,
  });

  const order = await Order.findById(payment.target.id);

  res.json({
    result: out.result,

order: {
  reference: order.reference,
  paymentMethod: order.paymentMethod,
  paymentStatus: order.paymentStatus,
  fulfilmentStatus: order.fulfilmentStatus,
  fulfilmentMethod: order.fulfilmentMethod,
  subtotal: order.subtotal,
  deliveryFee: order.deliveryFee,
  total: order.total,
  items: order.items.map((item) => ({
    name: item.name,
    qty: item.qty,
    unitPrice: item.unitPrice,
    lineTotal: item.lineTotal,
  })),
},
  });
}));


// Verify a restaurant food-order payment.
r.get('/:slug/restaurant-orders/verify', asyncH(async (req, res) => {
  const { b } = await liveStore(req.params.slug);

  if (b.businessType !== 'restaurant') {
    throw notFound('Restaurant order not found');
  }

  const reference = String(req.query.reference || '');

  const payment = await Payment.findOne({
    reference,
    purpose: 'restaurant_order',
    business: b._id,
  });

  if (!payment) {
    throw notFound('Restaurant order not found');
  }

  const out = await verifyAndApply(reference, {
    expectedContext: 'merchant',
    gatewayId: payment.gateway,
  });

  const order = await RestaurantOrder.findOne({
    _id: payment.target.id,
    business: b._id,
  });

  if (!order) {
    throw notFound('Restaurant order not found');
  }

  res.json({
  result: out.result,
  order: {
    reference: order.reference,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    fulfilmentStatus: order.fulfilmentStatus,
    fulfilmentMethod: order.fulfilmentMethod,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    items: order.items.map((item) => ({
      name: item.name,
      qty: item.qty,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
    })),
  },
});
}));

// Public restaurant order lookup.
r.post(
  '/:slug/restaurant-orders/lookup',
  checkoutLimiter,
  asyncH(async (req, res) => {
    const { b } = await liveStore(req.params.slug);

    if (b.businessType !== 'restaurant') {
      throw notFound('Restaurant order not found');
    }

    const body = parse(z.object({
      ref: z.string().trim().min(8).max(30),
      email: z.string().trim().email().max(200),
    }), req.body);

    const order = await RestaurantOrder.findOne({
      business: b._id,
      reference: body.ref.toUpperCase(),
      'customerInfo.email': body.email.toLowerCase(),
    });

    if (!order) {
      throw notFound('No restaurant order matches those details.');
    }

    res.json({
      order: {
        reference: order.reference,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        fulfilmentStatus: order.fulfilmentStatus,
        fulfilmentMethod: order.fulfilmentMethod,
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        total: order.total,
        items: order.items.map((item) => ({
          name: item.name,
          qty: item.qty,
          unitPrice: item.unitPrice,
          lineTotal: item.lineTotal,
        })),
      },
    });
  })
);

// Public order lookup.
r.post('/:slug/orders/lookup', checkoutLimiter, asyncH(async (req, res) => {
  const { b, accepting } = await liveStore(req.params.slug);

  requireCommerce(accepting);

  const body = parse(z.object({
    ref: z.string().max(30),
    email: z.string().email(),
  }), req.body);

  const order = await Order.findOne({
    business: b._id,
    ref: body.ref.toUpperCase(),
    'customerInfo.email': body.email.toLowerCase(),
  });

  if (!order) {
    throw notFound('No order matches those details');
  }

  res.json({
    order: {
      ref: order.ref,
      paymentStatus: order.paymentStatus,
      fulfilmentStatus: order.fulfilmentStatus,
      total: order.total,
      createdAt: order.createdAt,
    },
  });
}));

export default r;
