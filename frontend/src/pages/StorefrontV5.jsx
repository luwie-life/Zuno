
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { ShoppingBag, ArrowUpRight } from 'lucide-react';
import { useApi } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { naira } from '../lib/format.js';
import {
  normalizeStorefrontV5,
  getBusinessCapabilitiesV5,
} from '../lib/storefront.js';

function externalUrl(value) {
  const input = String(value || '').trim();
  if (!input) return '';

  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`);
    return ['http:', 'https:'].includes(url.protocol) && url.hostname
      ? url.href
      : '';
  } catch {
    return '';
  }
}

function localPath(target, context) {
  const value = String(target || '/').trim();
  if (!value || /^[a-z][a-z\d+.-]*:/i.test(value) || value.startsWith('//')) return '';

  const [pathname, ...queryParts] = value.split('?');
  const matchedPage = context.storefront.pages.find(
    (item) =>
      item.enabled !== false &&
      (item.id === pathname ||
        item.slug === pathname ||
        String(item.slug || '').replace(/^\/+|\/+$/g, '') === pathname.replace(/^\/+/, ''))
  );
  let path = matchedPage?.slug || (pathname.startsWith('/') ? pathname : `/${pathname}`);
  const query = queryParts.length ? `?${queryParts.join('?')}` : '';

  const pageExists = context.storefront.pages.some(
    (page) =>
      page.enabled !== false &&
      String(page.slug || '').replace(/^\/+|\/+$/g, '') ===
        path.replace(/^\/+|\/+$/g, '') &&
      !String(page.slug || '').replace(/^\/+|\/+$/g, '').includes('/')
  );
  const isHome = path === '/' && context.storefront.pages.some(
    (page) => page.enabled !== false && page.type === 'home'
  );
  const [first, second, ...rest] = path.split('/').filter(Boolean);

  if (
    !isHome &&
    !pageExists &&
    !(
      context.biz.acceptingServices &&
      ((first === 'services' && !second) ||
        (first === 'services' && second && !rest.length))
    ) &&
    !(
      context.biz.acceptingServices &&
      ((first === 'portfolio' && !second) ||
        (first === 'portfolio' && second && !rest.length))
    ) &&
    !(context.biz.acceptingOrders && first === 'p' && second && !rest.length) &&
    !(context.biz.acceptingOrders && ['checkout', 'order'].includes(first) && !second)
  ) {
    return '';
  }

  return `${context.storeBase}${path === '/' ? '' : path}${query}` || '/';
}

function resolveAction(action, context) {
  if (!action || typeof action !== 'object') return null;
  const target = String(action.target || action.value || '').trim();

  switch (action.type) {
    case 'none':
      return null;
    case 'navigate': {
      const href = localPath(target || '/', context);
      return href ? { kind: 'link', href } : null;
    }
    case 'external': {
      const href = externalUrl(target);
      return href ? { kind: 'external', href } : null;
    }
    case 'product': {
      if (!context.biz.acceptingOrders) return null;
      const id = target.match(/(?:^|\/)(?:p|products)\/([^/?#]+)/)?.[1] || target;
      if (!id || id.includes('/')) return null;
      return { kind: 'link', href: `${context.storeBase}/p/${encodeURIComponent(id)}` };
    }
    case 'service': {
      if (!context.biz.acceptingServices) return null;
      const id = target.match(/(?:^|\/)services\/([^/?#]+)/)?.[1] || target;
      return id && !id.includes('/')
        ? { kind: 'link', href: `${context.storeBase}/services/${encodeURIComponent(id)}` }
        : null;
    }
    case 'booking': {
      if (!context.biz.acceptingServices) return null;
      const id = target.match(/(?:^|\/)services\/([^/?#]+)/)?.[1];
      const route = id ? `/services/${encodeURIComponent(id)}` : '/services';
      return { kind: 'link', href: `${context.storeBase}${route}` };
    }
    case 'reservation': {
      if (!context.biz.acceptingReservations) return null;
      const href = localPath(target || '/reservations', context);
      return href ? { kind: 'link', href } : null;
    }
    case 'cart':
      return context.capabilities.productCommerce && context.openCart
        ? { kind: 'cart' }
        : null;
    case 'checkout':
      return context.biz.acceptingOrders
        ? { kind: 'link', href: `${context.storeBase}/checkout` }
        : null;
    case 'phone': {
      const phone = (target || context.biz.phone || '').replace(/[^\d+]/g, '');
      return /^\+?\d+$/.test(phone) ? { kind: 'external', href: `tel:${phone}` } : null;
    }
    case 'email': {
      const email = target || context.biz.email || '';
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ? { kind: 'external', href: `mailto:${email}` }
        : null;
    }
    default:
      return null;
  }
}

function Action({ action, context, color, children, className }) {
  const destination = resolveAction(action, context);
  if (!destination) return null;

  const classes = className ||
    'inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold';
  const style = { background: color, color: '#fff' };
  const content = (
    <>
      {children}
      <ArrowUpRight className="h-4 w-4" />
    </>
  );

  if (destination.kind === 'cart') {
    return (
      <button type="button" className={classes} style={style} onClick={context.openCart}>
        {content}
      </button>
    );
  }

  if (destination.kind === 'external') {
    return (
      <a
        href={destination.href}
        className={classes}
        style={style}
        target={destination.href.startsWith('http') ? '_blank' : undefined}
        rel={destination.href.startsWith('http') ? 'noopener noreferrer' : undefined}
      >
        {content}
      </a>
    );
  }

  return <Link to={destination.href} className={classes} style={style}>{content}</Link>;
}

function navigationAction(item) {
  const target = item.target || '';
  switch (item.type) {
    case 'external':
      return { type: 'external', target };
    case 'products':
      return { type: 'navigate', target: target || '/products' };
    case 'services':
      return { type: 'navigate', target: target || '/services' };
    case 'menu':
      return { type: 'navigate', target: target || '/menu' };
    case 'portfolio':
      return { type: 'navigate', target: target || '/portfolio' };
    case 'booking':
      return { type: 'booking', target };
    case 'cart':
      return { type: 'cart' };
    case 'contact':
      return { type: 'navigate', target: target || '/contact' };
    case 'page':
    default:
      return { type: 'navigate', target: target || '/' };
  }
}

function NavigationItem({ item, context }) {
  const destination = resolveAction(navigationAction(item), context);
  if (!destination) return null;

  if (destination.kind === 'cart') {
    return (
      <button type="button" onClick={context.openCart} className="hover:opacity-70">
        {item.label}
      </button>
    );
  }
  if (destination.kind === 'external') {
    return (
      <a href={destination.href} target={destination.href.startsWith('http') ? '_blank' : undefined}
        rel={destination.href.startsWith('http') ? 'noopener noreferrer' : undefined}
        className="hover:opacity-70">
        {item.label}
      </a>
    );
  }
  return <Link to={destination.href} className="hover:opacity-70">{item.label}</Link>;
}

function Block({ block, context, color, theme }) {
  if (!block || block.enabled === false) return null;

  const settings = block.settings || {};

  const style = {
    color: settings.color || undefined,
    textAlign: settings.align || undefined,
    fontSize: settings.fontSize
      ? `${Number(settings.fontSize)}px`
      : undefined,
  };

  switch (block.type) {
    case 'heading':
      return (
        <h2
          className="text-2xl font-bold tracking-tight md:text-4xl"
          style={style}
        >
          {settings.text || settings.content || ''}
        </h2>
      );

    case 'text':
      return (
        <p
          className="whitespace-pre-line text-sm leading-7 md:text-base"
          style={style}
        >
          {settings.text || settings.content || ''}
        </p>
      );

    case 'image':
      return settings.src || settings.url ? (
        <img
          src={settings.src || settings.url}
          alt={settings.alt || ''}
          className="max-h-[600px] w-full rounded-[var(--store-radius)] object-cover"
          loading="lazy"
        />
      ) : null;

    case 'button':
      return (
        <Action
          action={{
            type: settings.action || 'navigate',
            target: settings.target || '/',
          }}
          context={context}
          color={color}
        >
          {settings.label || 'Learn more'}
        </Action>
      );

    case 'divider':
      return <hr style={{ borderColor: theme.colors.border }} />;

    case 'spacer':
      return (
        <div
          aria-hidden="true"
          style={{
            height: Math.min(
              240,
              Math.max(8, Number(settings.height) || 32)
            ),
          }}
        />
      );

    case 'badge':
      return (
        <span
          className="inline-flex rounded-full px-3 py-1 text-xs font-semibold"
          style={{
            background: theme.colors.surface,
            color: theme.colors.text,
          }}
        >
          {settings.label || settings.text || ''}
        </span>
      );

    case 'link':
      return (
        <Action
          action={{
            type: settings.action || 'navigate',
            target: settings.target,
          }}
          context={context}
          color={color}
        >
          {settings.label || 'Learn more'}
        </Action>
      );

    case 'icon':
      return (
        <span className="text-3xl" aria-hidden="true">
          {settings.icon || ''}
        </span>
      );

    case 'video':
      return settings.url ? (
        <video
          src={settings.url}
          controls
          playsInline
          className="w-full rounded-[var(--store-radius)]"
        />
      ) : null;

    default:
      return null;
  }
}

function ProductGrid({ items, context }) {
  if (!items.length) {
    return (
      <p className="text-sm text-muted">
        Products will appear here when available.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {items.map((product) => (
        <article
          key={product.id}
          className="flex flex-col overflow-hidden rounded-[var(--store-radius)] border"
          style={{ borderColor: context.theme.colors.border }}
        >
          <Link
            to={`${context.storeBase}/p/${product.id}`}
            className="block aspect-square"
            style={{ background: context.theme.colors.surface }}
          >
            {product.images?.[0] ? (
              <img
                src={product.images[0]}
                alt={product.name}
                className="h-full w-full object-cover"
                loading="lazy"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-muted">
                <ShoppingBag className="h-8 w-8" />
              </div>
            )}
          </Link>

          <div className="flex flex-1 flex-col p-3">
            <Link
              to={`${context.storeBase}/p/${product.id}`}
              className="line-clamp-2 text-sm font-medium"
            >
              {product.name}
            </Link>

            <p className="mt-2 font-bold">{naira(product.price)}</p>

            <button
              type="button"
              className="mt-3 rounded-full border px-3 py-2 text-xs font-semibold"
              style={{
                borderColor: context.color,
                color: context.color,
              }}
              disabled={!product.inStock || !context.biz.acceptingOrders}
              onClick={() => context.cart?.add?.(product)}
            >
              {product.inStock ? 'Add to cart' : 'Out of stock'}
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

function ServiceGrid({ items, context }) {
  if (!items.length) {
    return (
      <p className="text-sm text-muted">
        Services will appear here when available.
      </p>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {items.map((service) => (
        <article
          key={service.id}
          className="rounded-[var(--store-radius)] border p-5"
          style={{ borderColor: context.theme.colors.border }}
        >
          <p className="text-xs uppercase tracking-wider text-muted">
            {service.category || 'Service'}
          </p>

          <h3 className="mt-2 text-xl font-semibold">
            {service.name}
          </h3>

          {service.description && (
            <p className="mt-3 text-sm leading-6 text-muted">
              {service.description}
            </p>
          )}

          <div className="mt-5 flex items-center justify-between gap-3">
            <strong>{naira(service.price)}</strong>

            <Link
              to={`${context.storeBase}/services/${service.id}`}
              className="rounded-full px-4 py-2 text-sm font-semibold text-white"
              style={{ background: context.color }}
            >
              Book
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
}

function MenuCategories({ categories, context }) {
  if (!categories.length) {
    return (
      <p className="text-sm text-muted">
        The menu will appear here when available.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      {categories.map((category) => (
        <section key={category._id || category.id}>
          <h3 className="mb-4 text-xl font-semibold">
            {category.name}
          </h3>

          <div className="grid gap-4 md:grid-cols-2">
            {(category.items || []).map((item) => (
              <article
                key={item._id || item.id}
                className="flex gap-4 rounded-[var(--store-radius)] border p-4"
                style={{ borderColor: context.theme.colors.border }}
              >
                {(item.imageUrl || item.image) && (
                  <img
                    src={item.imageUrl || item.image}
                    alt={item.name}
                    className="h-20 w-20 rounded-xl object-cover"
                    loading="lazy"
                  />
                )}

                <div className="min-w-0 flex-1">
                  <h4 className="font-semibold">{item.name}</h4>

                  {item.description && (
                    <p className="mt-1 text-sm text-muted">
                      {item.description}
                    </p>
                  )}

                  <p className="mt-2 font-bold">
                    {naira(item.price)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function DataSection({ section, context }) {
  const [searchParams] = useSearchParams();
  const source = section.dataSource;
  const type = source?.type || '';
  const limit = Math.min(
    100,
    Math.max(1, Number(source?.limit) || 8)
  );
  const category = type === 'products' ? searchParams.get('category') || '' : '';

  const endpoint = useMemo(() => {
    switch (type) {
      case 'products':
        return `/store/${context.slug}/products?${new URLSearchParams({
          limit: String(limit),
          ...(category ? { category } : {}),
        })}`;

      case 'product-categories':
        return `/store/${context.slug}`;

      case 'services':
        return `/store/${context.slug}/services`;

      case 'projects':
        return `/store/${context.slug}/portfolio`;

      case 'menu-categories':
      case 'menu-items':
        return `/store/${context.slug}/menu`;

      default:
        return '';
    }
  }, [type, context.slug, limit, category]);

  const { data, loading, error } = useApi(
    () =>
      endpoint
        ? api(endpoint, { auth: false })
        : Promise.resolve(null),
    [endpoint]
  );

  if (type === 'products' && !context.biz.acceptingOrders) {
    return <p className="text-sm text-muted">Product shopping is not available right now.</p>;
  }
  if (type === 'services' && !context.biz.acceptingServices) {
    return <p className="text-sm text-muted">Service bookings are not available right now.</p>;
  }
  if ((type === 'menu-categories' || type === 'menu-items') && !context.biz.acceptingMenu) {
    return <p className="text-sm text-muted">The menu is not available right now.</p>;
  }
  if (type === 'projects' && !context.biz.acceptingServices) {
    return <p className="text-sm text-muted">The portfolio is not available right now.</p>;
  }

  if (loading) {
    return <p className="py-6 text-sm text-muted">Loading…</p>;
  }

  if (error) {
    return (
      <p className="py-6 text-sm text-muted">
        This content is temporarily unavailable.
      </p>
    );
  }

  if (type === 'products') {
    return (
      <>
        {category && (
          <Link
            to={`${context.storeBase}/products`}
            className="mb-4 inline-block text-sm underline"
          >
            View all products
          </Link>
        )}
        <ProductGrid items={(data?.items || []).slice(0, limit)} context={context} />
      </>
    );
  }

  if (type === 'product-categories') {
    const categories = (data?.categories || []).slice(0, limit);

    if (!categories.length) {
      return (
        <p className="text-sm text-muted">
          Product collections will appear here when available.
        </p>
      );
    }

    return (
      <div className="flex flex-wrap gap-3">
        {categories.map((category) => (
          <Link
            key={category._id}
            to={`${context.storeBase}/products?category=${category._id}`}
            className="rounded-full border px-5 py-3 text-sm font-medium transition hover:opacity-70"
            style={{ borderColor: context.theme.colors.border }}
          >
            {category.name}
          </Link>
        ))}
      </div>
    );
  }

  if (type === 'services') {
    return (
      <ServiceGrid
        items={(data?.items || []).slice(0, limit)}
        context={context}
      />
    );
  }

  if (type === 'menu-categories' || type === 'menu-items') {
    return (
      <MenuCategories
        categories={(data?.categories || []).slice(0, limit)}
        context={context}
      />
    );
  }

  if (type === 'projects') {
    const projects = (data?.items || []).slice(0, limit);

    if (!projects.length) {
      return (
        <p className="text-sm text-muted">
          Projects will appear here when available.
        </p>
      );
    }

    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {projects.map((project) => (
          <article
            key={project.id}
            className="overflow-hidden rounded-[var(--store-radius)] border"
          >
            {project.coverImage && (
              <img
                src={project.coverImage}
                alt={project.title}
                className="aspect-[4/3] w-full object-cover"
                loading="lazy"
              />
            )}

            <div className="p-4">
              <h3 className="font-semibold">{project.title}</h3>

              {project.summary && (
                <p className="mt-2 text-sm text-muted">
                  {project.summary}
                </p>
              )}
            </div>
          </article>
        ))}
      </div>
    );
  }

  return null;
}

function ReservationForm({ context, color }) {
  const minDate = useMemo(() => {
    const today = new Date();
    return [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-');
  }, []);
  const [reservation, setReservation] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const date = [
      tomorrow.getFullYear(),
      String(tomorrow.getMonth() + 1).padStart(2, '0'),
      String(tomorrow.getDate()).padStart(2, '0'),
    ].join('-');
    return {
      date,
      startTime: '',
      partySize: '2',
      name: '',
      email: '',
      phone: '',
      note: '',
    };
  });

  if (!context.biz.acceptingReservations) {
    return (
      <p className="mt-4 text-sm text-muted">
        Table reservations are not available right now. Please contact the business directly.
      </p>
    );
  }

  if (reservation) {
    return (
      <div className="mt-6 rounded-xl border p-5" style={{ borderColor: context.theme.colors.border }}>
        <h3 className="text-lg font-semibold">Reservation request sent</h3>
        <p className="mt-2 text-sm text-muted">
          The business will confirm your request. Reference: <strong>{reservation.reference}</strong>
        </p>
      </div>
    );
  }

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await api(`/store/${context.slug}/reservations`, {
        method: 'POST',
        auth: false,
        body: {
          date: form.date,
          startTime: form.startTime,
          partySize: Number(form.partySize),
          customer: {
            name: form.name,
            email: form.email,
            phone: form.phone,
            note: form.note || undefined,
          },
        },
      });
      setReservation(response.reservation);
    } catch (failure) {
      setError(failure.message || 'Could not send your reservation request.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 grid max-w-2xl gap-4 sm:grid-cols-2">
      <label className="text-sm font-medium">
        Date
        <input required type="date" min={minDate} value={form.date}
          onChange={(event) => setForm({ ...form, date: event.target.value })}
          className="input mt-1 w-full" />
      </label>
      <label className="text-sm font-medium">
        Time
        <input required type="time" value={form.startTime}
          onChange={(event) => setForm({ ...form, startTime: event.target.value })}
          className="input mt-1 w-full" />
      </label>
      <label className="text-sm font-medium">
        Party size
        <input required type="number" min="1" max="50" value={form.partySize}
          onChange={(event) => setForm({ ...form, partySize: event.target.value })}
          className="input mt-1 w-full" />
      </label>
      <label className="text-sm font-medium">
        Full name
        <input required value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
          className="input mt-1 w-full" />
      </label>
      <label className="text-sm font-medium">
        Email
        <input required type="email" value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })}
          className="input mt-1 w-full" />
      </label>
      <label className="text-sm font-medium">
        Phone
        <input required type="tel" value={form.phone}
          onChange={(event) => setForm({ ...form, phone: event.target.value })}
          className="input mt-1 w-full" />
      </label>
      <label className="text-sm font-medium sm:col-span-2">
        Note (optional)
        <textarea value={form.note}
          onChange={(event) => setForm({ ...form, note: event.target.value })}
          className="input mt-1 w-full" rows="3" />
      </label>
      {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      <button type="submit" disabled={busy} className="rounded-full px-5 py-3 text-sm font-semibold text-white sm:col-span-2"
        style={{ background: color }}>
        {busy ? 'Sending request…' : 'Request a reservation'}
      </button>
    </form>
  );
}

function Section({ section, context }) {
  if (!section || section.enabled === false) return null;

  const settings = section.settings || {};
  const type = section.type;

  if (
    (type.includes('product') && !context.capabilities.productCommerce) ||
    (type.includes('service') && !context.capabilities.serviceBookings) ||
    (type.includes('menu') && !context.capabilities.menu) ||
    (type.includes('reservation') && !context.capabilities.tableReservations)
  ) {
    return null;
  }

  const heading = settings.heading || settings.title || '';
  const description = settings.description || settings.subtitle || '';

  const blocks = (section.blocks || []).filter(
    (block) => block.enabled !== false
  );

  const sectionContent = section.dataSource ? (
    <DataSection section={section} context={context} />
  ) : (
    <div className="space-y-5">
      {blocks.map((block) => (
        <Block
          key={block.id}
          block={block}
          context={context}
          color={context.color}
          theme={context.theme}
        />
      ))}
    </div>
  );

  if (type === 'announcement') {
    return (
      <div
        className="px-4 py-3 text-center text-sm font-medium"
        style={{ background: context.theme.colors.surface }}
      >
        {settings.text || settings.heading || ''}
      </div>
    );
  }

  if (type === 'hero') {
    const image = settings.image || settings.backgroundImage || '';
    const primary = settings.primaryAction || {};
    const secondary = settings.secondaryAction || {};

    return (
      <section
        className="relative flex min-h-[420px] items-center overflow-hidden px-6 py-16 md:px-12"
        style={{
          borderRadius: 'var(--store-radius)',
          background: image
            ? `linear-gradient(90deg, rgba(0,0,0,.58), rgba(0,0,0,.12)), url("${image}") center/cover`
            : context.theme.colors.surface,
          color: image ? '#fff' : context.theme.colors.text,
        }}
      >
        <div className="max-w-3xl space-y-5">
          {settings.eyebrow && (
            <p className="text-xs font-semibold uppercase tracking-[.22em] opacity-70">
              {settings.eyebrow}
            </p>
          )}

          <h1 className="text-4xl font-bold leading-tight md:text-6xl">
            {settings.heading || context.biz.name}
          </h1>

          {description && (
            <p className="max-w-2xl text-base leading-7 opacity-80">
              {description}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            {primary.label && (
              <Action
                action={primary}
                context={context}
                color={context.color}
              >
                {primary.label}
              </Action>
            )}

            {secondary.label && (
              <Action
                action={secondary}
                context={context}
                color={context.color}
              >
                {secondary.label}
              </Action>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (type === 'image-text') {
    const image = settings.image || '';

    return (
      <section className="grid items-center gap-8 md:grid-cols-2">
        {image && (
          <img
            src={image}
            alt={settings.imageAlt || heading}
            className="max-h-[520px] w-full rounded-[var(--store-radius)] object-cover"
            loading="lazy"
          />
        )}

        <div className="space-y-4">
          {heading && <h2 className="text-3xl font-bold">{heading}</h2>}

          {description && (
            <p className="whitespace-pre-line text-sm leading-7 text-muted">
              {description}
            </p>
          )}

          {sectionContent}
        </div>
      </section>
    );
  }

  if (
    type === 'call-to-action' ||
    type === 'booking-cta' ||
    type === 'reservation-cta'
  ) {
    if (type === 'reservation-cta' && context.pageSlug === 'reservations') {
      return (
        <section
          className="rounded-[var(--store-radius)] px-6 py-10 md:px-10"
          style={{ background: context.theme.colors.surface }}
        >
          {heading && <h2 className="text-2xl font-bold md:text-3xl">{heading}</h2>}
          {description && <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">{description}</p>}
          <ReservationForm context={context} color={context.color} />
        </section>
      );
    }

    const target =
      type === 'booking-cta'
        ? '/services'
        : type === 'reservation-cta'
          ? '/reservations'
          : settings.buttonTarget || '/contact';

    return (
      <section
        className="rounded-[var(--store-radius)] px-6 py-10 md:px-10"
        style={{ background: context.theme.colors.surface }}
      >
        {heading && (
          <h2 className="text-2xl font-bold md:text-3xl">
            {heading}
          </h2>
        )}

        {description && (
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            {description}
          </p>
        )}

        {type === 'booking-cta' && !context.biz.acceptingServices && (
          <p className="mt-4 text-sm text-muted">Appointments are not available right now.</p>
        )}
        {type === 'reservation-cta' && !context.biz.acceptingReservations && (
          <p className="mt-4 text-sm text-muted">Table reservations are not available right now.</p>
        )}

        <div className="mt-6">
          <Action
            action={{
              type: type === 'booking-cta'
                ? 'booking'
                : type === 'reservation-cta'
                  ? 'reservation'
                  : 'navigate',
              target,
            }}
            context={context}
            color={context.color}
          >
            {settings.buttonLabel || 'Get started'}
          </Action>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-5">
      {(heading || description) && (
        <header>
          {heading && (
            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
              {heading}
            </h2>
          )}

          {description && (
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
              {description}
            </p>
          )}
        </header>
      )}

      {sectionContent}
    </section>
  );
}

export function StorefrontV5({ pageSlug = 'home' }) {
  const outlet = useOutletContext() || {};
  const biz = outlet.biz || {};

  const storefront = useMemo(
    () =>
      normalizeStorefrontV5(
        biz.storefront?.config || biz.storefront || {}
      ),
    [biz.storefront]
  );

  const pages = storefront.pages || [];

  const slug = String(pageSlug || 'home').replace(/^\/+|\/+$/g, '');

  const page = pages.find((item) => {
    const path = String(item.slug || '').replace(/^\/+|\/+$/g, '');

    return (
      path === slug ||
      (slug === 'home' && (path === '' || item.type === 'home'))
    );
  });

  const theme = storefront.theme;
  const color = theme.colors.primary;
  const storeBase = outlet.storeBase ?? `/store/${biz.slug || ''}`;

  const capabilities = getBusinessCapabilitiesV5(biz.businessType);

  const context = {
    biz,
    slug: outlet.slug || biz.slug,
    storeBase,
    color,
    theme,
    capabilities,
    cart: outlet.cart,
    openCart: outlet.openCart,
    storefront,
    pageSlug: String(page?.slug || '').replace(/^\/+|\/+$/g, ''),
  };
  const enabledSections = (page?.sections || []).filter(
    (section) => section.enabled !== false
  );

  const navigation = (storefront.navigation?.primary || []).filter(
    (item) => item.enabled !== false
  );
  const footerNavigation = (storefront.navigation?.footer || []).filter(
    (item) => item.enabled !== false
  );
  const flattenNavigation = (items) =>
    items.flatMap((item) => [
      item,
      ...(item.children || []).filter((child) => child.enabled !== false),
    ]);

  const radius = {
    none: '0px',
    small: '8px',
    medium: '16px',
    large: '26px',
    full: '9999px',
  }[theme.tokens.radius] || '16px';

  const contentWidth = {
    narrow: '760px',
    standard: '1120px',
    wide: '1440px',
    full: '100%',
  }[theme.tokens.contentWidth] || '1120px';

  if (!page || page.enabled === false) {
    return (
      <div className="mx-auto max-w-2xl py-20 text-center">
        <h1 className="text-3xl font-bold">Page not found</h1>

        <p className="mt-3 text-sm text-muted">
          This page is not available.
        </p>

        <Link
          to={storeBase || '/'}
          className="mt-6 inline-block underline"
        >
          Back to home
        </Link>
      </div>
    );
  }

  return (
    <div
      data-zuno-storefront-version="5"
      style={{
        background: theme.colors.background,
        color: theme.colors.text,
        fontFamily: `${theme.typography.bodyFont}, sans-serif`,
        '--store-radius': radius,
        '--store-primary': color,
        '--store-content-width': contentWidth,
      }}
    >
      <header
        className="border-b"
        style={{ borderColor: theme.colors.border }}
      >
        <div className="mx-auto flex min-h-16 max-w-[var(--store-content-width)] items-center justify-between gap-6 px-5">
          <Link
            to={storeBase || '/'}
            className="flex items-center gap-3 font-semibold"
          >
            {storefront.identity.logo && (
              <img
                src={storefront.identity.logo}
                alt=""
                className="h-9 w-9 rounded-lg object-cover"
              />
            )}

            <span>
              {storefront.identity.displayName || biz.name}
            </span>
          </Link>

          <nav className="flex flex-wrap items-center justify-end gap-4 text-sm">
            {flattenNavigation(navigation).map((item) => (
              <NavigationItem
                key={item.id}
                item={item}
                context={context}
              />
            ))}

            {context.cart && context.capabilities.productCommerce && (
              <button
                type="button"
                onClick={outlet.openCart}
                className="relative p-2"
                aria-label={`Cart, ${context.cart.count} items`}
              >
                <ShoppingBag className="h-5 w-5" />

                {context.cart.count > 0 && (
                  <span className="ml-1 text-xs">
                    {context.cart.count}
                  </span>
                )}
              </button>
            )}
          </nav>
        </div>
      </header>

      {storefront.identity.announcement && (
        <div
          className="px-4 py-3 text-center text-sm"
          style={{ background: theme.colors.surface }}
        >
          {storefront.identity.announcement}
        </div>
      )}

      <main className="mx-auto w-full max-w-[var(--store-content-width)] space-y-14 px-5 py-10 md:py-16">
        {enabledSections.length ? (
          enabledSections.map((section) => (
            <Section
              key={section.id}
              section={section}
              context={context}
            />
          ))
        ) : (
          <section className="py-12 text-center">
            <h1 className="text-2xl font-semibold">{page.name}</h1>
            <p className="mt-3 text-sm text-muted">This page does not have any content yet.</p>
          </section>
        )}
      </main>

      <footer
        className="border-t px-5 py-10 text-sm"
        style={{ borderColor: theme.colors.border }}
      >
        <div className="mx-auto flex max-w-[var(--store-content-width)] flex-wrap justify-between gap-6">
          <div>
            <p className="font-semibold">
              {storefront.identity.displayName || biz.name}
            </p>

            {storefront.identity.tagline && (
              <p className="mt-2 text-muted">
                {storefront.identity.tagline}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-4">
            {flattenNavigation(footerNavigation).map((item) => (
                <NavigationItem
                  key={item.id}
                  item={item}
                  context={context}
                />
            ))}
          </div>

          <p className="w-full text-xs text-muted">
            Store powered by Zuno
          </p>
        </div>
      </footer>
    </div>
  );
}
