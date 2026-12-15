
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  MapPin,
  ShoppingBag,
  XCircle,
} from 'lucide-react';

import { api, qs } from '../lib/api.js';
import { naira } from '../lib/format.js';
import {
  Badge,
  Empty,
  ErrorNote,
  Input,
  Loading,
  Spinner,
} from '../components/ui.jsx';

export function RestaurantCheckout({ context }) {
  const { biz, cart, slug, color, storeBase } = context;
  const navigate = useNavigate();

  const deliveryAvailable = biz.deliveryInfo?.available === true;
  const paystackAvailable = biz.paymentOptions?.paystack === true;
  const codAvailable = biz.paymentOptions?.cashOnDelivery === true;

  const [fulfilmentMethod, setFulfilmentMethod] = useState(
    deliveryAvailable ? 'delivery' : 'pickup'
  );

  const [paymentMethod, setPaymentMethod] = useState(
    paystackAvailable
      ? 'paystack'
      : codAvailable
        ? 'cash_on_delivery'
        : ''
  );

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    line: '',
    city: '',
    state: '',
    note: '',
  });

  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const isDelivery = fulfilmentMethod === 'delivery';
  const deliveryFee = isDelivery
    ? Number(biz.deliveryInfo?.fee ?? 0)
    : 0;
  const total = cart.subtotal + deliveryFee;

  const update = (field) => (event) => {
    setForm((current) => ({
      ...current,
      [field]: event.target.value,
    }));
  };

  if (cart.items.length === 0) {
    return (
      <Empty
        title="Your order is empty"
        hint="Add something from the restaurant menu before checking out."
        icon={ShoppingBag}
        action={
          <Link className="btn-primary" to={storeBase || '/'}>
            Back to menu
          </Link>
        }
      />
    );
  }

  const submit = async (event) => {
    event.preventDefault();
    setError(null);

    if (!biz.acceptingMenu) {
      setError(new Error('This restaurant is not currently accepting orders.'));
      return;
    }

    if (!paymentMethod) {
      setError(new Error('This restaurant has not enabled a payment method.'));
      return;
    }

    if (isDelivery && !deliveryAvailable) {
      setError(new Error('Delivery is unavailable. Please choose pickup.'));
      return;
    }

    if (isDelivery && (!form.line.trim() || !form.city.trim() || !form.state.trim())) {
      setError(new Error('Enter your complete delivery address.'));
      return;
    }

    setBusy(true);

    try {
      const response = await api(`/store/${slug}/restaurant-orders`, {
        method: 'POST',
        auth: false,
        body: {
          items: cart.items.map((item) => ({
            menuItemId: item.id,
            qty: item.qty,
          })),
          fulfilmentMethod,
          paymentMethod,
          customer: {
            name: form.name.trim(),
            email: form.email.trim(),
            phone: form.phone.trim(),
            ...(isDelivery
              ? {
                  address: {
                    line: form.line.trim(),
                    city: form.city.trim(),
                    state: form.state.trim(),
                  },
                }
              : {}),
          },
          note: form.note.trim() || undefined,
        },
      });

      if (paymentMethod === 'cash_on_delivery') {
        cart.clear();

        navigate(
          `${storeBase}/order?orderRef=${encodeURIComponent(response.orderRef)}`,
          { state: { orderEmail: form.email.trim() } }
        );
        return;
      }

      if (!response.authorizationUrl) {
        throw new Error('Unable to start payment. Please try again.');
      }

      window.location.assign(response.authorizationUrl);
    } catch (failure) {
      setError(failure);
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-[1.2fr_0.8fr]">
      <form onSubmit={submit} className="space-y-5">
        <div>
          <Link
            to={storeBase || '/'}
            className="text-sm text-muted underline"
          >
            Back to menu
          </Link>
          <h1 className="mt-3 text-3xl font-bold">Restaurant checkout</h1>
          <p className="mt-1 text-sm text-muted">
            Enter your details to place your order with {biz.name}.
          </p>
        </div>

        <ErrorNote error={error} />

        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">Your details</h2>

          <Input
            id="restaurant-customer-name"
            label="Full name"
            autoComplete="name"
            required
            value={form.name}
            onChange={update('name')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="restaurant-customer-email"
              label="Email address"
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={update('email')}
            />

            <Input
              id="restaurant-customer-phone"
              label="Phone number"
              type="tel"
              autoComplete="tel"
              required
              value={form.phone}
              onChange={update('phone')}
            />
          </div>
        </section>

        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">How would you like your order?</h2>

          {deliveryAvailable && (
            <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${
              isDelivery ? 'border-forest-500 bg-forest-500/5' : 'border-line'
            }`}>
              <input
                type="radio"
                name="fulfilment"
                value="delivery"
                checked={isDelivery}
                onChange={() => setFulfilmentMethod('delivery')}
                className="mt-1"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">Delivery</span>
                <span className="mt-1 block text-sm text-muted">
                  Have your order delivered to your address.
                </span>
                {biz.deliveryInfo?.estimatedTime && (
                  <span className="mt-1 block text-xs text-muted">
                    Estimated time: {biz.deliveryInfo.estimatedTime}
                  </span>
                )}
              </span>
              <strong className="text-sm">{naira(deliveryFee || biz.deliveryInfo?.fee || 0)}</strong>
            </label>
          )}

          <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${
            !isDelivery ? 'border-forest-500 bg-forest-500/5' : 'border-line'
          }`}>
            <input
              type="radio"
              name="fulfilment"
              value="pickup"
              checked={!isDelivery}
              onChange={() => setFulfilmentMethod('pickup')}
              className="mt-1"
            />
            <span>
              <span className="block font-medium">Pickup</span>
              <span className="mt-1 block text-sm text-muted">
                Collect your order from the restaurant.
              </span>
            </span>
          </label>

          {isDelivery && (
            <div className="space-y-4 border-t border-line pt-4">
              <div className="flex items-center gap-2 text-sm font-medium">
                <MapPin className="h-4 w-4" />
                Delivery address
              </div>

              <Input
                id="restaurant-address-line"
                label="Street address"
                autoComplete="street-address"
                required
                value={form.line}
                onChange={update('line')}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="restaurant-address-city"
                  label="City"
                  required
                  value={form.city}
                  onChange={update('city')}
                />
                <Input
                  id="restaurant-address-state"
                  label="State"
                  required
                  value={form.state}
                  onChange={update('state')}
                />
              </div>

              {biz.deliveryInfo?.details && (
                <p className="rounded-xl bg-paper p-3 text-sm text-muted">
                  {biz.deliveryInfo.details}
                </p>
              )}
            </div>
          )}
        </section>

        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">Payment method</h2>

          {paystackAvailable && (
            <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${
              paymentMethod === 'paystack'
                ? 'border-forest-500 bg-forest-500/5'
                : 'border-line'
            }`}>
              <input
                type="radio"
                name="restaurant-payment"
                value="paystack"
                checked={paymentMethod === 'paystack'}
                onChange={() => setPaymentMethod('paystack')}
                className="mt-1"
              />
              <span>
                <span className="block font-medium">Pay online</span>
                <span className="mt-1 block text-sm text-muted">
                  Pay securely through Paystack.
                </span>
              </span>
            </label>
          )}

          {codAvailable && (
            <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${
              paymentMethod === 'cash_on_delivery'
                ? 'border-forest-500 bg-forest-500/5'
                : 'border-line'
            }`}>
              <input
                type="radio"
                name="restaurant-payment"
                value="cash_on_delivery"
                checked={paymentMethod === 'cash_on_delivery'}
                onChange={() => setPaymentMethod('cash_on_delivery')}
                className="mt-1"
              />
              <span>
                <span className="block font-medium">
                  {isDelivery ? 'Cash on delivery' : 'Pay when I collect'}
                </span>
                <span className="mt-1 block text-sm text-muted">
                  Place your order now and pay the restaurant when you receive it.
                </span>
              </span>
            </label>
          )}

          {!paystackAvailable && !codAvailable && (
            <p className="rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
              This restaurant has not enabled a payment method yet. Please contact the restaurant.
            </p>
          )}
        </section>

        <section className="card space-y-3 p-5">
          <h2 className="font-semibold">Additional note</h2>
          <Input
            id="restaurant-order-note"
            label="Order note (optional)"
            placeholder="Any instructions for the restaurant?"
            value={form.note}
            onChange={update('note')}
          />
        </section>

        <button
          type="submit"
          className="btn-primary w-full"
          style={{ background: color }}
          disabled={busy || !paymentMethod || !biz.acceptingMenu}
        >
          {busy ? (
            <Spinner className="text-white" />
          ) : paymentMethod === 'cash_on_delivery' ? (
            'Place restaurant order'
          ) : (
            `Pay ${naira(total)}`
          )}
        </button>

        {!biz.acceptingMenu && (
          <p className="text-sm text-danger">
            This restaurant is currently not accepting orders.
          </p>
        )}
      </form>

      <aside className="card h-fit p-5">
        <h2 className="font-semibold">Your order</h2>

        <ul className="mt-4 space-y-3">
          {cart.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-3 text-sm">
              <span className="min-w-0">
                <span className="font-medium">{item.qty} × {item.name}</span>
              </span>
              <span className="shrink-0">{naira(item.qty * item.price)}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between">
            <span className="text-muted">Subtotal</span>
            <span>{naira(cart.subtotal)}</span>
          </div>

          <div className="flex justify-between">
            <span className="text-muted">Delivery</span>
            <span>{isDelivery ? naira(deliveryFee) : 'Free'}</span>
          </div>

          <div className="flex justify-between border-t border-line pt-3 text-base font-bold">
            <span>Total</span>
            <span>{naira(total)}</span>
          </div>
        </div>

        <p className="mt-4 text-xs text-muted">
          Menu prices and availability are checked again by the restaurant when your order is submitted.
        </p>
      </aside>
    </div>
  );
}

export function RestaurantOrder({ context }) {
  const { slug, cart, storeBase } = context;
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const paymentReference =
    searchParams.get('reference') ||
    searchParams.get('trxref');

  const orderReference = searchParams.get('orderRef');
  const orderEmail = location.state?.orderEmail || '';

  const [state, setState] = useState(
    paymentReference || (orderReference && orderEmail)
      ? { loading: true }
      : {}
  );

  const [lookup, setLookup] = useState({
    ref: orderReference || '',
    email: '',
  });

  const [lookupError, setLookupError] = useState(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        if (paymentReference) {
          const response = await api(
            `/store/${slug}/restaurant-orders/verify${qs({
              reference: paymentReference,
            })}`,
            { auth: false }
          );

          if (!active) return;

          setState({
            order: response.order,
            result: response.result,
          });

          if (response.order?.paymentStatus === 'paid') {
            cart.clear();
          }

          return;
        }

        if (orderReference && orderEmail) {
          const response = await api(
            `/store/${slug}/restaurant-orders/lookup`,
            {
              method: 'POST',
              auth: false,
              body: {
                ref: orderReference,
                email: orderEmail,
              },
            }
          );

          if (!active) return;

          setState({ order: response.order, lookedUp: true });
          cart.clear();
        }
      } catch (error) {
        if (active) setState({ error });
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [paymentReference, orderReference, orderEmail, slug]); // eslint-disable-line

  const findOrder = async (event) => {
    event.preventDefault();
    setLookupError(null);
    setState({ loading: true });

    try {
      const response = await api(
        `/store/${slug}/restaurant-orders/lookup`,
        {
          method: 'POST',
          auth: false,
          body: {
            ref: lookup.ref.trim(),
            email: lookup.email.trim(),
          },
        }
      );

      setState({ order: response.order, lookedUp: true });
      cart.clear();
    } catch (error) {
      setState({});
      setLookupError(error);
    }
  };

  const order = state.order;
  const isCod = order?.paymentMethod === 'cash_on_delivery';
  const reference = order?.reference || order?.ref;

  return (
    <div className="mx-auto max-w-xl">
      {state.loading && (
        <Loading
          text={
            paymentReference
              ? 'Confirming your payment'
              : 'Retrieving your restaurant order'
          }
        />
      )}

      {state.error && <ErrorNote error={state.error} />}

      {order && (
        <div className="card p-6">
          <div className="text-center">
            {order.paymentStatus === 'paid' ? (
              <CheckCircle2 className="mx-auto h-11 w-11 text-forest-500" />
            ) : order.paymentStatus === 'pending' ? (
              <Clock className="mx-auto h-11 w-11 text-mango" />
            ) : (
              <XCircle className="mx-auto h-11 w-11 text-danger" />
            )}

            <h1 className="mt-3 text-2xl font-bold">
              {isCod
                ? 'Your order has been received'
                : order.paymentStatus === 'paid'
                  ? 'Payment successful'
                  : order.paymentStatus === 'pending'
                    ? 'Payment is pending'
                    : 'Payment not completed'}
            </h1>

            <p className="mt-2 text-sm text-muted">Order reference</p>
            <p className="font-display text-2xl font-bold">{reference}</p>

            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Badge>{isCod ? 'Cash on delivery' : order.paymentStatus}</Badge>
              <Badge>{order.fulfilmentStatus?.replaceAll('_', ' ')}</Badge>
              <Badge>
                {order.fulfilmentMethod === 'delivery' ? 'Delivery' : 'Pickup'}
              </Badge>
            </div>
          </div>

          <div className="mt-6 border-t border-line pt-5">
            <h2 className="font-semibold">Order summary</h2>

            <ul className="mt-3 space-y-3 text-sm">
              {(order.items || []).map((item, index) => (
                <li
                  key={`${item.menuItem || item.name}-${index}`}
                  className="flex justify-between gap-3"
                >
                  <span>{item.qty} × {item.name}</span>
                  <span className="shrink-0">
                    {naira(item.lineTotal ?? item.unitPrice * item.qty)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Subtotal</span>
                <span>{naira(order.subtotal)}</span>
              </div>

              <div className="flex justify-between">
                <span className="text-muted">Delivery</span>
                <span>{naira(order.deliveryFee || 0)}</span>
              </div>

              <div className="flex justify-between border-t border-line pt-3 text-base font-bold">
                <span>Total</span>
                <span>{naira(order.total)}</span>
              </div>
            </div>
          </div>

          {isCod && (
            <p className="mt-5 rounded-xl bg-paper p-4 text-sm text-muted">
              {order.fulfilmentMethod === 'delivery'
                ? 'Your order has been sent to the restaurant. Pay when your food is delivered.'
                : 'Your order has been sent to the restaurant. Pay when you collect your food.'}
            </p>
          )}

          {state.result === 'rejected' && (
            <p className="mt-4 text-sm text-danger">
              We could not confirm this payment. If you were charged, contact the restaurant with your order reference.
            </p>
          )}

          <div className="mt-6 text-center">
            <Link className="btn-primary inline-flex" to={storeBase || '/'}>
              Back to restaurant
            </Link>
          </div>
        </div>
      )}

      {!state.loading && !order && (
        <>
          <div className="text-center">
            <h1 className="text-2xl font-bold">Track your restaurant order</h1>
            <p className="mt-2 text-sm text-muted">
              Enter the order reference and email address used at checkout.
            </p>
          </div>

          <form onSubmit={findOrder} className="card mt-5 space-y-4 p-5">
            <ErrorNote error={lookupError} />

            <Input
              id="restaurant-order-reference"
              label="Order reference"
              required
              value={lookup.ref}
              onChange={(event) =>
                setLookup((current) => ({ ...current, ref: event.target.value }))
              }
            />

            <Input
              id="restaurant-order-email"
              label="Checkout email"
              type="email"
              required
              value={lookup.email}
              onChange={(event) =>
                setLookup((current) => ({ ...current, email: event.target.value }))
              }
            />

            <button className="btn-primary w-full" disabled={!lookup.ref || !lookup.email}>
              Find my order
            </button>
          </form>

          <div className="mt-5 text-center">
            <Link className="text-sm underline" to={storeBase || '/'}>
              Back to restaurant
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
