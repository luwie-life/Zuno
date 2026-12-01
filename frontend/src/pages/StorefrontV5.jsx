
import { Link, useOutletContext } from 'react-router-dom';
import { useMemo } from 'react';
import { ShoppingBag, ArrowUpRight } from 'lucide-react';
import { useApi } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { naira } from '../lib/format.js';
import {
  normalizeStorefrontV5,
  getBusinessCapabilitiesV5,
} from '../lib/storefront.js';

function localPath(target, storeBase = '') {
  const value = String(target || '/').trim();

  if (/^(https?:\/\/|mailto:|tel:)/i.test(value)) return value;

  const path = value.startsWith('/') ? value : `/${value}`;

  if (path === '/') return storeBase || '/';

  return `${storeBase}${path}`;
}

function Action({ action, storeBase, color, children }) {
  if (!action || action.type === 'none') return null;

  const target = action.target || action.value || '/';
  const external =
    action.type === 'external' ||
    /^(https?:\/\/|mailto:|tel:)/i.test(target);

  const href = external ? target : localPath(target, storeBase);

  const className =
    'inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold';

  const style = {
    background: color,
    color: '#fff',
  };

  return external ? (
    <a
      href={href}
      className={className}
      style={style}
      target={/^https?:\/\//i.test(href) ? '_blank' : undefined}
      rel="noreferrer"
    >
      {children}
      <ArrowUpRight className="h-4 w-4" />
    </a>
  ) : (
    <Link to={href} className={className} style={style}>
      {children}
      <ArrowUpRight className="h-4 w-4" />
    </Link>
  );
}

function Block({ block, storeBase, color, theme }) {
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
          storeBase={storeBase}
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
          storeBase={storeBase}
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
  const source = section.dataSource;
  const type = source?.type || '';
  const limit = Math.min(
    100,
    Math.max(1, Number(source?.limit) || 8)
  );

  const endpoint = useMemo(() => {
    switch (type) {
      case 'products':
        return `/store/${context.slug}/products?limit=${limit}`;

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
  }, [type, context.slug, limit]);

  const { data, loading, error } = useApi(
    () =>
      endpoint
        ? api(endpoint, { auth: false })
        : Promise.resolve(null),
    [endpoint]
  );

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
      <ProductGrid
        items={(data?.items || []).slice(0, limit)}
        context={context}
      />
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
          storeBase={context.storeBase}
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
                storeBase={context.storeBase}
                color={context.color}
              >
                {primary.label}
              </Action>
            )}

            {secondary.label && (
              <Action
                action={secondary}
                storeBase={context.storeBase}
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

        <div className="mt-6">
          <Action
            action={{ type: 'navigate', target }}
            storeBase={context.storeBase}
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
  const storeBase = outlet.storeBase || `/store/${biz.slug || ''}`;

  const capabilities = getBusinessCapabilitiesV5(biz.businessType);

  const context = {
    biz,
    slug: outlet.slug || biz.slug,
    storeBase,
    color,
    theme,
    capabilities,
    cart: outlet.cart,
  };

  const navigation = (storefront.navigation?.primary || []).filter(
    (item) => item.enabled !== false
  );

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
            {navigation.map((item) => (
              <Link
                key={item.id}
                to={localPath(item.target, storeBase)}
                className="hover:opacity-70"
              >
                {item.label}
              </Link>
            ))}

            {context.cart && (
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
        {page.sections
          .filter((section) => section.enabled !== false)
          .map((section) => (
            <Section
              key={section.id}
              section={section}
              context={context}
            />
          ))}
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
            {storefront.navigation?.footer
              ?.filter((item) => item.enabled !== false)
              .map((item) => (
                <Link
                  key={item.id}
                  to={localPath(item.target, storeBase)}
                >
                  {item.label}
                </Link>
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
