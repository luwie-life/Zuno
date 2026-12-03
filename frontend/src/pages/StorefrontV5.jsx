
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { ShoppingBag, ArrowUpRight, Menu, X } from 'lucide-react';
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

function Action({ action, context, color, children, className, variant = 'primary' }) {
  const destination = resolveAction(action, context);
  if (!destination) return null;

  const classes = className ||
    'inline-flex min-h-12 items-center justify-center gap-2 rounded-[var(--store-button-radius)] px-5 py-3 text-sm font-semibold transition duration-200 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';
  const style = variant === 'secondary'
    ? {
        background: 'transparent',
        color: 'inherit',
        borderColor: context.theme.colors.border,
        outlineColor: color,
      }
    : {
        background: color,
        color: '#fff',
        outlineColor: color,
      };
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

function NavigationItem({ item, context, onNavigate, mobile = false }) {
  const destination = resolveAction(navigationAction(item), context);
  if (!destination) return null;
  const className = mobile
    ? 'flex min-h-12 min-w-0 items-center justify-between break-words border-b px-1 text-base font-medium last:border-b-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2'
    : 'shrink-0 whitespace-nowrap py-2 text-sm font-medium transition hover:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4';

  if (destination.kind === 'cart') {
    return (
      <button type="button" onClick={() => { context.openCart(); onNavigate?.(); }} className={className}>
        <span>{item.label}</span>
        {mobile && <ShoppingBag className="h-4 w-4" aria-hidden="true" />}
      </button>
    );
  }
  if (destination.kind === 'external') {
    return (
      <a href={destination.href} onClick={onNavigate} target={destination.href.startsWith('http') ? '_blank' : undefined}
        rel={destination.href.startsWith('http') ? 'noopener noreferrer' : undefined}
        className={className}>
        {item.label}
      </a>
    );
  }
  return <Link to={destination.href} onClick={onNavigate} className={className}>{item.label}</Link>;
}

function EmptyState({ title, description, icon: Icon = ShoppingBag }) {
  return (
    <div
      className="flex min-h-40 flex-col items-center justify-center rounded-[var(--store-radius)] border border-dashed px-6 py-9 text-center"
      style={{ borderColor: 'var(--store-border)', background: 'var(--store-surface)' }}
    >
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full"
        style={{ background: 'var(--store-background)', color: 'var(--store-primary)' }}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="font-semibold">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-muted">{description}</p>}
    </div>
  );
}

function LoadingGrid({ count = 4 }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4" aria-label="Loading items" aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="overflow-hidden rounded-[var(--store-radius)] border p-2"
          style={{ borderColor: 'var(--store-border)' }}>
          <div className="aspect-[4/5] animate-pulse rounded-[var(--store-radius)]"
            style={{ background: 'var(--store-surface)' }} />
          <div className="space-y-2 p-2 pt-4">
            <div className="h-3 w-4/5 animate-pulse rounded" style={{ background: 'var(--store-surface)' }} />
            <div className="h-3 w-2/5 animate-pulse rounded" style={{ background: 'var(--store-surface)' }} />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading storefront content…</span>
    </div>
  );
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
    fontFamily: block.type === 'heading' ? 'var(--store-heading-font)' : undefined,
    fontWeight: block.type === 'heading' ? 'var(--store-heading-weight)' : undefined,
  };

  switch (block.type) {
    case 'heading':
      return (
        <h2
          className="break-words text-2xl font-bold tracking-tight sm:text-3xl md:text-4xl"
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
      <EmptyState
        title="Nothing to show just yet"
        description="New products will appear here as soon as they’re available."
      />
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9 md:grid-cols-3 lg:grid-cols-4">
      {items.map((product) => (
        <article
          key={product.id}
          className="group flex min-w-0 flex-col overflow-hidden rounded-[var(--store-radius)] border transition duration-200 hover:-translate-y-1 hover:shadow-lg"
          style={{ borderColor: context.theme.colors.border, background: context.theme.colors.background }}
        >
          <Link
            to={`${context.storeBase}/p/${product.id}`}
            className="block aspect-[4/5] overflow-hidden"
            style={{ background: context.theme.colors.surface }}
          >
            {product.images?.[0] ? (
              <img
                src={product.images[0]}
                alt={product.name}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                loading="lazy"
              />
            ) : (
              <div className="flex h-full items-center justify-center" style={{ color: context.theme.colors.muted }}>
                <ShoppingBag className="h-9 w-9 opacity-50" />
              </div>
            )}
          </Link>

          <div className="flex flex-1 flex-col p-3 sm:p-4">
            <Link
              to={`${context.storeBase}/p/${product.id}`}
              className="line-clamp-2 min-h-10 text-sm font-medium leading-5 sm:text-base"
            >
              {product.name}
            </Link>

            <p className="mt-2 text-base font-semibold">{naira(product.price)}</p>

            <button
              type="button"
              className="mt-4 min-h-11 w-full rounded-[var(--store-button-radius)] px-3 py-2 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
              style={{
                background: context.color,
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
      <EmptyState
        title="Services coming soon"
        description="Available services and appointments will be listed here."
      />
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
      {items.map((service) => (
        <article
          key={service.id}
          className="flex min-w-0 flex-col rounded-[var(--store-radius)] border p-5 sm:p-6"
          style={{ borderColor: context.theme.colors.border, background: context.theme.colors.surface }}
        >
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-muted">
            {service.category || 'Service'}
          </p>

          <h3 className="mt-3 break-words text-xl font-semibold sm:text-2xl">
            {service.name}
          </h3>

          {service.description && (
            <p className="mt-3 flex-1 text-sm leading-7 text-muted">
              {service.description}
            </p>
          )}

          <div className="mt-5 flex items-center justify-between gap-3">
            <strong className="text-lg">{naira(service.price)}</strong>

            <Link
              to={`${context.storeBase}/services/${service.id}`}
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--store-button-radius)] px-5 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5"
              style={{ background: context.color }}
            >
              View service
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
      <EmptyState
        title="Our menu is being prepared"
        description="Please check back soon for dishes and drinks."
      />
    );
  }

  return (
    <div className="space-y-10 sm:space-y-14">
      {categories.map((category) => (
        <section key={category._id || category.id} className="min-w-0">
          <div className="mb-5 flex items-center gap-4">
            <h3 className="shrink-0 text-xl font-semibold sm:text-2xl">
              {category.name}
            </h3>
            <span className="h-px flex-1" style={{ background: context.theme.colors.border }} />
          </div>

          {!category.items?.length ? (
            <p className="text-sm text-muted">Items will be added to this menu soon.</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 md:gap-4">
              {(category.items || []).map((item) => (
                <article
                  key={item._id || item.id}
                  className="flex min-w-0 gap-3 rounded-[var(--store-radius)] border p-3 sm:gap-4 sm:p-4"
                  style={{ borderColor: context.theme.colors.border, background: context.theme.colors.background }}
                >
                  {(item.imageUrl || item.image) && (
                    <img
                      src={item.imageUrl || item.image}
                      alt={item.name}
                      className="h-20 w-20 shrink-0 rounded-[calc(var(--store-radius)-4px)] object-cover sm:h-24 sm:w-24"
                      loading="lazy"
                    />
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="break-words font-semibold">{item.name}</h4>
                      <p className="shrink-0 text-sm font-semibold">{naira(item.price)}</p>
                    </div>

                    {item.description && (
                      <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted">
                        {item.description}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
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
    return type === 'products' || type === 'services' || type === 'projects'
      ? <LoadingGrid count={type === 'products' ? 4 : 3} />
      : (
        <div className="flex items-center justify-center gap-3 rounded-[var(--store-radius)] border px-5 py-10 text-sm text-muted"
          style={{ borderColor: context.theme.colors.border }}>
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
          Loading storefront content…
        </div>
      );
  }

  if (error) {
    return (
      <EmptyState
        title="Content is temporarily unavailable"
        description="Please try again in a little while."
      />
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
        <EmptyState
          title="Collections coming soon"
          description="Product categories will appear here once they’re ready."
        />
      );
    }

    return (
      <div className="flex flex-wrap gap-3">
        {categories.map((category) => (
          <Link
            key={category._id}
            to={`${context.storeBase}/products?category=${category._id}`}
            className="inline-flex min-h-11 items-center rounded-full border px-5 py-2.5 text-sm font-medium transition hover:-translate-y-0.5 hover:shadow-sm"
            style={{ borderColor: context.theme.colors.border, background: context.theme.colors.background }}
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
        <EmptyState
          title="New work is on the way"
          description="Selected projects will be featured here."
        />
      );
    }

    return (
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
        {projects.map((project) => (
          <article
            key={project.id}
            className="group min-w-0 overflow-hidden rounded-[var(--store-radius)] border"
            style={{ borderColor: context.theme.colors.border, background: context.theme.colors.background }}
          >
            {project.coverImage && (
              <img
                src={project.coverImage}
                alt={project.title}
                className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                loading="lazy"
              />
            )}

            <div className="p-4">
              <h3 className="break-words text-lg font-semibold">{project.title}</h3>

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
      <button type="submit" disabled={busy} className="min-h-12 rounded-[var(--store-button-radius)] px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2"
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
    const alignment = settings.alignment === 'center'
      ? 'items-center text-center'
      : settings.alignment === 'right'
        ? 'items-end text-right'
        : 'items-start text-left';

    return (
      <section
        className="relative isolate flex min-h-[360px] items-center overflow-hidden px-5 py-12 sm:min-h-[420px] sm:px-8 sm:py-16 md:px-12 lg:min-h-[480px]"
        style={{
          borderRadius: 'var(--store-radius)',
          background: context.theme.colors.surface,
          color: image ? '#fff' : context.theme.colors.text,
        }}
      >
        {image && (
          <>
            <img src={image} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
            <div className="absolute inset-0 -z-10"
              style={{ background: 'linear-gradient(90deg, rgba(0,0,0,.68), rgba(0,0,0,.18))' }} />
          </>
        )}
        <div className={`flex w-full max-w-3xl flex-col gap-5 ${alignment}`}>
          {settings.eyebrow && (
            <p
              className="text-xs font-semibold uppercase tracking-[.2em] opacity-80 sm:tracking-[.24em]"
              style={{ color: image ? '#fff' : context.theme.colors.secondary }}
            >
              {settings.eyebrow}
            </p>
          )}

          <h1 className="max-w-full break-words text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl"
            style={{ fontFamily: 'var(--store-heading-font)', fontWeight: 'var(--store-heading-weight)' }}>
            {settings.heading || context.biz.name}
          </h1>

          {description && (
            <p className="max-w-2xl text-sm leading-7 opacity-90 sm:text-base">
              {description}
            </p>
          )}

          <div className={`flex w-full flex-col gap-3 pt-1 sm:w-auto sm:flex-row ${settings.alignment === 'center' ? 'sm:justify-center' : settings.alignment === 'right' ? 'sm:justify-end' : ''}`}>
            {primary.label && (
              <Action
                action={primary}
                context={context}
                color={context.color}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[var(--store-button-radius)] px-6 py-3 text-sm font-semibold shadow-sm transition hover:-translate-y-0.5 sm:w-auto"
              >
                {primary.label}
              </Action>
            )}

            {secondary.label && (
              <Action
                action={secondary}
                context={context}
                color={context.color}
                variant="secondary"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[var(--store-button-radius)] border px-6 py-3 text-sm font-semibold transition hover:-translate-y-0.5 sm:w-auto"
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
    const imageFirst = settings.imagePosition !== 'right';

    return (
      <section className={image ? 'grid min-w-0 items-center gap-6 sm:gap-10 md:grid-cols-2' : 'min-w-0'}>
        {image && (
          <img
            src={image}
            alt={settings.imageAlt || heading}
            className={`aspect-[4/3] max-h-[560px] w-full rounded-[var(--store-radius)] object-cover md:aspect-[5/4] ${imageFirst ? '' : 'md:order-2'}`}
            loading="lazy"
          />
        )}

        <div className="min-w-0 space-y-4">
          {heading && <h2 className="break-words text-2xl font-bold tracking-tight sm:text-3xl"
            style={{ fontFamily: 'var(--store-heading-font)', fontWeight: 'var(--store-heading-weight)' }}>{heading}</h2>}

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
          className="rounded-[var(--store-radius)] border px-5 py-8 sm:px-8 sm:py-10 md:px-10"
          style={{ background: context.theme.colors.surface, borderColor: context.theme.colors.border }}
        >
          {heading && <h2 className="text-2xl font-bold md:text-3xl"
            style={{ fontFamily: 'var(--store-heading-font)', fontWeight: 'var(--store-heading-weight)' }}>{heading}</h2>}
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
        className="overflow-hidden rounded-[var(--store-radius)] border px-5 py-8 sm:px-8 sm:py-10 md:px-10"
        style={{ background: context.theme.colors.surface, borderColor: context.theme.colors.border }}
      >
        {heading && (
          <h2 className="max-w-3xl break-words text-2xl font-bold tracking-tight sm:text-3xl md:text-4xl"
            style={{ fontFamily: 'var(--store-heading-font)', fontWeight: 'var(--store-heading-weight)' }}>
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
    <section className="min-w-0 space-y-5">
      {(heading || description) && (
        <header>
          {heading && (
            <h2 className="break-words text-2xl font-bold tracking-tight sm:text-3xl"
              style={{ fontFamily: 'var(--store-heading-font)', fontWeight: 'var(--store-heading-weight)' }}>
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
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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
  const sectionSpacing = {
    compact: '2.75rem',
    comfortable: '4rem',
    spacious: '5.5rem',
  }[theme.tokens.spacing] || '4rem';
  const buttonRadius = {
    square: '2px',
    rounded: radius,
    pill: '9999px',
  }[theme.tokens.buttonStyle] || radius;
  const allNavigation = flattenNavigation(navigation);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [mobileNavOpen]);

  if (!page || page.enabled === false) {
    return (
      <div
        className="mx-auto my-8 max-w-2xl rounded-[var(--store-radius)] px-6 py-16 text-center sm:my-12 sm:px-10 sm:py-20"
        style={{
          background: theme.colors.surface,
          color: theme.colors.text,
          '--store-radius': radius,
          '--store-heading-font': `${theme.typography.headingFont}, sans-serif`,
          '--store-heading-weight': theme.typography.headingWeight,
        }}
      >
        <h1 className="text-3xl font-bold"
          style={{ fontFamily: 'var(--store-heading-font)', fontWeight: 'var(--store-heading-weight)' }}>
          Page not found
        </h1>

        <p className="mt-3 text-sm text-muted">
          This page is not available.
        </p>

        <Link
          to={storeBase || '/'}
          className="mt-7 inline-flex min-h-11 items-center justify-center rounded-[var(--store-button-radius)] px-5 py-3 text-sm font-semibold text-white"
          style={{ background: color, '--store-button-radius': buttonRadius }}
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
        fontWeight: theme.typography.bodyWeight,
        '--store-radius': radius,
        '--store-button-radius': buttonRadius,
        '--store-primary': color,
        '--store-surface': theme.colors.surface,
        '--store-border': theme.colors.border,
        '--store-background': theme.colors.background,
        '--store-muted': theme.colors.muted,
        '--store-heading-font': `${theme.typography.headingFont}, sans-serif`,
        '--store-heading-weight': theme.typography.headingWeight,
        '--store-section-space': sectionSpacing,
        '--store-content-width': contentWidth,
      }}
    >
      <style>
        {`[data-zuno-storefront-version="5"] .text-muted { color: var(--store-muted); }
        [data-zuno-storefront-version="5"] h1,
        [data-zuno-storefront-version="5"] h2,
        [data-zuno-storefront-version="5"] h3,
        [data-zuno-storefront-version="5"] h4 {
          font-family: var(--store-heading-font);
          font-weight: var(--store-heading-weight);
        }`}
      </style>
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{ borderColor: theme.colors.border, background: `${theme.colors.background}F2` }}
      >
        <div className="mx-auto flex min-h-16 max-w-[var(--store-content-width)] items-center justify-between gap-3 px-4 sm:gap-6 sm:px-6">
          <Link
            to={storeBase || '/'}
            className="flex min-w-0 items-center gap-2 font-semibold sm:gap-3"
            onClick={() => setMobileNavOpen(false)}
          >
            {storefront.identity.logo && (
              <img
                src={storefront.identity.logo}
                alt=""
                className="h-9 w-9 shrink-0 rounded-lg object-cover"
              />
            )}

            <span className="truncate">
              {storefront.identity.displayName || biz.name}
            </span>
          </Link>

          <nav className="hidden min-w-0 max-w-[calc(100vw-15rem)] items-center justify-start gap-4 overflow-x-auto lg:flex xl:gap-7">
            {allNavigation.map((item) => (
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
                className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-[var(--store-surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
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
          <div className="flex shrink-0 items-center gap-1 lg:hidden">
            {context.cart && context.capabilities.productCommerce && (
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  outlet.openCart();
                }}
                className="relative flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                aria-label={`Cart, ${context.cart.count} items`}
              >
                <ShoppingBag className="h-5 w-5" />
                {context.cart.count > 0 && (
                  <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
                    style={{ background: color }}>
                    {context.cart.count}
                  </span>
                )}
              </button>
            )}
            {allNavigation.length > 0 && (
              <button
                type="button"
                className="flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-[var(--store-surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileNavOpen}
                aria-controls="storefront-mobile-navigation"
                onClick={() => setMobileNavOpen((open) => !open)}
              >
                {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            )}
          </div>
        </div>
        <nav id="storefront-mobile-navigation"
          hidden={!mobileNavOpen}
          className="border-t px-5 py-2 lg:hidden"
          style={{ borderColor: theme.colors.border, background: theme.colors.background }}
          aria-label="Store navigation">
          <div className="mx-auto max-w-[var(--store-content-width)]">
            {allNavigation.map((item) => (
              <NavigationItem key={item.id} item={item} context={context}
                mobile onNavigate={() => setMobileNavOpen(false)} />
            ))}
          </div>
        </nav>
      </header>

      {storefront.identity.announcement && (
        <div
          className="px-4 py-3 text-center text-xs font-medium sm:text-sm"
          style={{ background: theme.colors.surface, color: theme.colors.text }}
        >
          {storefront.identity.announcement}
        </div>
      )}

      <main className="mx-auto flex w-full max-w-[var(--store-content-width)] flex-col gap-[var(--store-section-space)] px-4 py-8 sm:px-6 sm:py-12 md:px-8 md:py-16">
        {enabledSections.length ? (
          enabledSections.map((section) => (
            <Section
              key={section.id}
              section={section}
              context={context}
            />
          ))
        ) : (
          <section className="rounded-[var(--store-radius)] border border-dashed px-6 py-14 text-center"
            style={{ borderColor: theme.colors.border, background: theme.colors.surface }}>
            <h1 className="text-2xl font-semibold"
              style={{ fontFamily: 'var(--store-heading-font)', fontWeight: 'var(--store-heading-weight)' }}>
              {page.name}
            </h1>
            <p className="mt-3 text-sm text-muted">This page does not have any content yet.</p>
          </section>
        )}
      </main>

      <footer
        className="border-t px-4 py-8 text-sm sm:px-6 sm:py-10"
        style={{ borderColor: theme.colors.border, background: theme.colors.surface }}
      >
        <div className="mx-auto flex max-w-[var(--store-content-width)] flex-col justify-between gap-7 sm:flex-row sm:flex-wrap sm:gap-6">
          <div className="min-w-0">
            <p className="font-semibold">
              {storefront.identity.displayName || biz.name}
            </p>

            {storefront.identity.tagline && (
              <p className="mt-2 text-muted">
                {storefront.identity.tagline}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 sm:justify-end">
            {flattenNavigation(footerNavigation).map((item) => (
              <NavigationItem key={item.id} item={item} context={context} />
            ))}
          </div>

          <p className="text-xs text-muted sm:w-full">
            Store powered by Zuno
          </p>
        </div>
      </footer>
    </div>
  );
}
