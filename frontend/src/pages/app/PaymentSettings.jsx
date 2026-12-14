
import { useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Link2Off,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { api } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { dateTime } from '../../lib/format.js';
import {
  Badge,
  Card,
  ErrorNote,
  Input,
  Loading,
  Notice,
  PageHeader,
  useApi,
  useToast,
} from '../../components/ui.jsx';

export default function PaymentSettings() {
  const { ctx } = useAuth();

  const {
    data,
    loading,
    error,
    reload,
  } = useApi(() => api('/payments/gateways', { biz: true }), []);

  const toast = useToast();

  const [secretKey, setSecretKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [tested, setTested] = useState(null);

  const owner = ctx?.role === 'owner';
  const gateway = data?.gateways?.find(
    (g) => g.provider === 'paystack'
  );

  const cashOnDelivery =
    data?.paymentOptions?.cashOnDelivery !== false;

  const send = async (path, body) => {
    setBusy(true);
    setErr(null);

    try {
      return await api(path, {
        method: 'POST',
        biz: true,
        body,
      });
    } catch (e) {
      setErr(e);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const updateCashOnDelivery = async (enabled) => {
    setBusy(true);
    setErr(null);

    try {
      await api('/payments/storefront-options', {
        method: 'PATCH',
        biz: true,
        body: {
          cashOnDelivery: enabled,
        },
      });

      await reload();

      toast(
        enabled
          ? 'Cash on delivery enabled'
          : 'Cash on delivery disabled'
      );
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };

  const testConnection = async () => {
    if (!secretKey) return;

    const result = await send(
      '/payments/gateways/paystack/test',
      { secretKey }
    );

    if (result) {
      setTested(result);
      toast('Paystack connection verified');
    }
  };

  const connect = async () => {
    if (!secretKey) return;

    const result = await send(
      '/payments/gateways/paystack/connect',
      { secretKey }
    );

    if (result) {
      setSecretKey('');
      setTested(null);
      await reload();
      toast('Merchant Paystack account connected');
    }
  };

  const disconnect = async () => {
    if (
      !window.confirm(
        'Disconnect this Paystack account? New online payments will be blocked. Existing transaction records are retained.'
      )
    ) {
      return;
    }

    setBusy(true);
    setErr(null);

    try {
      await api('/payments/gateways/paystack', {
        method: 'DELETE',
        biz: true,
      });

      await reload();
      toast('Paystack disconnected');
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };

  const makeDefault = async () => {
    setBusy(true);
    setErr(null);

    try {
      await api('/payments/gateways/default', {
        method: 'PATCH',
        biz: true,
        body: { provider: 'paystack' },
      });

      await reload();
      toast('Default payment provider updated');
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Payment settings"
        sub="Choose how customers can pay for orders from your storefront."
      />

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorNote error={error} />
      ) : (
        <div className="max-w-3xl space-y-4">
          <Notice>
            <span className="font-semibold">
              Your business receives its customer payments directly.
            </span>{' '}
            Zuno does not collect or pool your store or POS revenue.
            Platform subscription payments use a separate Zuno-owned
            Paystack account.
          </Notice>

          {err && <ErrorNote error={err} />}

          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex gap-3">
                <div className="rounded-xl bg-forest-50 p-2.5 text-forest">
                  <Truck className="h-5 w-5" />
                </div>

                <div>
                  <h2 className="font-semibold">
                    Cash on delivery
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    Let customers place orders and pay you when
                    their items are delivered.
                  </p>
                </div>
              </div>

              <Badge tone={cashOnDelivery ? 'ok' : 'warn'}>
                {cashOnDelivery ? 'Enabled' : 'Disabled'}
              </Badge>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
              <div>
                <p className="text-sm font-medium">
                  Accept cash on delivery
                </p>
                <p className="mt-1 text-xs text-muted">
                  Customers will see this option during checkout.
                </p>
              </div>

              {owner ? (
                <label className="inline-flex cursor-pointer items-center gap-3">
                  <span className="text-sm text-muted">
                    {cashOnDelivery ? 'On' : 'Off'}
                  </span>

                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={cashOnDelivery}
                    disabled={busy}
                    onChange={(e) =>
                      updateCashOnDelivery(e.target.checked)
                    }
                  />

                  <span className="relative h-6 w-11 rounded-full bg-gray-300 transition peer-checked:bg-forest peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-forest peer-disabled:opacity-50">
                    <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
                  </span>
                </label>
              ) : (
                <p className="text-xs text-muted">
                  Only the business owner can change this setting.
                </p>
              )}
            </div>
          </Card>

          {(data.providers || []).map((provider) => {
            const connected =
              provider.id === 'paystack' && gateway?.connected;

            return (
              <Card key={provider.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex gap-3">
                    <div className="rounded-xl bg-forest-50 p-2.5 text-forest">
                      <CreditCard className="h-5 w-5" />
                    </div>

                    <div>
                      <h2 className="font-semibold">
                        {provider.name}
                      </h2>
                      <p className="text-sm text-muted">
                        Customer online checkout
                        {provider.refunds ? ' · refunds' : ''}
                      </p>
                    </div>
                  </div>

                  <Badge tone={connected ? 'ok' : 'warn'}>
                    {connected ? 'Connected' : 'Not connected'}
                  </Badge>
                </div>

                {connected && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-paper p-3 text-sm">
                    <div>
                      <p className="font-medium">
                        Account {gateway.maskedAccount || 'connected'}
                      </p>
                      <p className="text-xs text-muted">
                        {gateway.testedAt
                          ? `Last tested ${dateTime(gateway.testedAt)}`
                          : 'Connection test recorded'}
                      </p>
                    </div>

                    <div className="flex gap-2">
                      {data.defaultProvider === provider.id ? (
                        <Badge tone="ok">Default</Badge>
                      ) : (
                        owner && (
                          <button
                            className="btn-secondary !min-h-9 !py-1.5"
                            disabled={busy}
                            onClick={makeDefault}
                          >
                            Make default
                          </button>
                        )
                      )}

                      {owner && (
                        <button
                          className="btn-ghost !min-h-9 !py-1.5 text-danger"
                          disabled={busy}
                          onClick={disconnect}
                        >
                          <Link2Off className="h-4 w-4" />
                          Disconnect
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {!connected && (
                  <p className="mt-3 text-sm text-muted">
                    Online checkout is unavailable until this
                    merchant connects a valid account. There is
                    no fallback to Zuno's payment credentials.
                  </p>
                )}

                {owner && (
                  <div className="mt-4 border-t border-line pt-4">
                    <label
                      className="mb-1 block text-sm font-medium"
                      htmlFor="merchant-paystack-secret"
                    >
                      Paystack secret key
                    </label>

                    <Input
                      id="merchant-paystack-secret"
                      type="password"
                      autoComplete="new-password"
                      value={secretKey}
                      onChange={(e) => {
                        setSecretKey(e.target.value);
                        setTested(null);
                      }}
                      placeholder="sk_test_… or sk_live_…"
                      hint="Sent only to Zuno's backend, encrypted at rest, and never returned to this browser. Use a test key first."
                    />

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        className="btn-secondary"
                        type="button"
                        disabled={busy || !secretKey}
                        onClick={testConnection}
                      >
                        <ShieldCheck className="h-4 w-4" />
                        Test connection
                      </button>

                      <button
                        className="btn-primary"
                        type="button"
                        disabled={busy || !secretKey}
                        onClick={connect}
                      >
                        {connected
                          ? 'Replace connection'
                          : 'Connect account'}
                      </button>
                    </div>

                    {tested && (
                      <p className="mt-3 flex items-center gap-2 text-sm text-forest">
                        <CheckCircle2 className="h-4 w-4" />
                        Connection valid
                        {tested.accountName
                          ? ` · ${tested.accountName}`
                          : ''}.
                        Connect to save it securely.
                      </p>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
