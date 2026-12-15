
import {
  RestaurantOrder,
  MenuItem,
} from '../models/index.js';
import { bad, conflict } from '../lib/errors.js';
import { newReference } from '../lib/tokens.js';
import { startPayment } from './payments.js';
import { env } from '../config/env.js';

export async function createRestaurantOrder(business, body) {
  const { items: requested, customer, fulfilmentMethod, paymentMethod, note } = body;

  if (
    fulfilmentMethod === 'delivery' &&
    !business.deliveryInfo?.available
  ) {
    throw bad('Delivery is not currently available. Please choose pickup.');
  }

  if (
    paymentMethod === 'cash_on_delivery' &&
    !business.storefrontPaymentOptions?.cashOnDelivery
  ) {
    throw bad('Cash on delivery is not available for this restaurant.');
  }

  const ids = requested.map((item) => item.menuItemId);

  if (new Set(ids).size !== ids.length) {
    throw bad('Your cart contains duplicate menu items.');
  }

  const menuItems = await MenuItem.find({
    _id: { $in: ids },
    business: business._id,
    published: true,
    available: true,
  });

  const byId = new Map(
    menuItems.map((item) => [String(item._id), item])
  );

  const items = requested.map((requestedItem) => {
    const menuItem = byId.get(String(requestedItem.menuItemId));

    if (!menuItem) {
      throw conflict(
        'A menu item in your cart is no longer available.'
      );
    }

    return {
      menuItem: menuItem._id,
      name: menuItem.name,
      unitPrice: menuItem.price,
      qty: requestedItem.qty,
      lineTotal: menuItem.price * requestedItem.qty,
    };
  });

  const subtotal = items.reduce(
    (sum, item) => sum + item.lineTotal,
    0
  );

  const deliveryFee =
  fulfilmentMethod === 'delivery'
    ? Number(business.deliveryInfo?.fee ?? 0)
    : 0;

  const total = subtotal + deliveryFee;

  if (!Number.isSafeInteger(total) || total <= 0) {
    throw bad('The order total is invalid.');
  }

  const reference = newReference('FOOD', 8);

  const order = await RestaurantOrder.create({
    business: business._id,
    reference,
    customerInfo: {
      name: customer.name,
      email: customer.email.toLowerCase(),
      phone: customer.phone,
      address: fulfilmentMethod === 'delivery'
        ? customer.address
        : undefined,
      note: note || '',
    },
    items,
    fulfilmentMethod,
    fulfilmentStatus: 'new',
    subtotal,
    deliveryFee,
    total,
    paymentMethod,
    paymentStatus: 'pending',
    history: [{
      action: 'order_placed',
      note: `${fulfilmentMethod === 'delivery' ? 'Delivery' : 'Pickup'} order placed through the restaurant storefront.`,
    }],
  });

  if (paymentMethod === 'cash_on_delivery') {
    return {
      order,
      authorizationUrl: null,
      paymentReference: null,
    };
  }

  try {
    const callbackUrl =
      `${env.frontendUrl}/store/${business.slug}/order`;

    const { payment, authorizationUrl } = await startPayment({
      business: business._id,
      purpose: 'restaurant_order',
      amount: order.total,
      email: order.customerInfo.email,
      target: {
        kind: 'RestaurantOrder',
        id: order._id,
      },
      callbackUrl,
    });

    order.paymentReference = payment.reference;
    await order.save();

    return {
      order,
      authorizationUrl,
      paymentReference: payment.reference,
    };
  } catch (error) {
    await RestaurantOrder.updateOne(
      { _id: order._id, paymentStatus: 'pending' },
      {
        paymentStatus: 'failed',
        fulfilmentStatus: 'cancelled',
        $push: {
          history: {
            action: 'payment_initialization_failed',
          },
        },
      }
    );

    throw error;
  }
}

export async function finalizeRestaurantOrderPayment(orderId, payment) {
  const order = await RestaurantOrder.findOneAndUpdate(
    {
      _id: orderId,
      business: payment.business,
      total: payment.amount,
      paymentStatus: 'pending',
      paymentMethod: 'paystack',
      paymentReference: payment.reference,
    },
    {
      paymentStatus: 'paid',
      $push: {
        history: {
          action: 'payment_verified',
          note: payment.reference,
        },
      },
    },
    { new: true }
  );

  // Idempotent: a repeated webhook/verification must not change the order.
  if (!order) {
    const existing = await RestaurantOrder.findOne({
      _id: orderId,
      business: payment.business,
      paymentReference: payment.reference,
      paymentStatus: 'paid',
    });

    if (existing) return existing;

    throw conflict('Restaurant order could not be matched to this payment.');
  }

  return order;
}

export async function failRestaurantOrderPayment(orderId) {
  await RestaurantOrder.updateOne(
    {
      _id: orderId,
      paymentMethod: 'paystack',
      paymentStatus: 'pending',
    },
    {
      paymentStatus: 'failed',
      fulfilmentStatus: 'cancelled',
      $push: {
        history: {
          action: 'payment_failed',
        },
      },
    }
  );
}
