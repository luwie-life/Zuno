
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
import {
  getStorefrontTemplate,
} from '@shared/storefront/templates/registry.js';
import { normalizeBusinessType } from '@shared/storefront/contract.js';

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

function textValue(value) {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function sortRecords(items, sort, getName = (item) => item?.name || item?.title) {
  if (!['name-asc', 'name-desc', 'price-asc', 'price-desc'].includes(sort)) {
    return items;
  }

  const direction = sort.endsWith('-desc') ? -1 : 1;
  const byPrice = sort.startsWith('price-');

  return [...items].sort((left, right) => {
    if (byPrice) {
      const leftPrice = typeof left?.price === 'number' && Number.isFinite(left.price)
        ? left.price
        : null;
      const rightPrice = typeof right?.price === 'number' && Number.isFinite(right.price)
        ? right.price
        : null;

      if (leftPrice === null) return rightPrice === null ? 0 : 1;
      if (rightPrice === null) return -1;
      return (leftPrice - rightPrice) * direction;
    }

    return textValue(getName(left)).localeCompare(
      textValue(getName(right)),
      undefined,
      { sensitivity: 'base', numeric: true }
    ) * direction;
  });
}

function sortMenuCategories(categories, sort) {
  const validCategories = Array.isArray(categories)
    ? categories.filter(isRecord)
    : [];
  const orderedCategories = sort.startsWith('name-')
    ? sortRecords(validCategories, sort, (category) => category.name)
    : validCategories;

  return orderedCategories.map((category) => ({
    ...category,
    items: sortRecords(
      Array.isArray(category.items) ? category.items.filter(isRecord) : [],
      sort
    ),
  }));
}

function withDataSourceNotice(content, notice) {
  return notice ? (
    <div className="space-y-3">
      <p role="status" className="text-sm text-muted">{notice}</p>
      {content}
    </div>
  ) : content;
}

function getUnsupportedModeReason(type, mode, itemIds, category) {
  const supportedModes = {
    products: ['all', 'published', 'newest', 'category', 'manual'],
    'product-categories': ['all', 'published'],
    services: ['all', 'published'],
    projects: ['all', 'published', 'featured'],
    'menu-categories': ['all', 'published'],
    'menu-items': ['all', 'published'],
    testimonials: ['all', 'published'],
  };

  if (!supportedModes[type]?.includes(mode)) {
    return `The “${mode}” selection is not supported by this public data source.`;
  }
  if (type === 'products' && category && !/^[a-f\d]{24}$/i.test(category)) {
    return 'The selected product category is not valid.';
  }
  if (mode === 'category' && !/^[a-f\d]{24}$/i.test(category)) {
    return 'Choose a valid product category to use category filtering.';
  }
  if (mode === 'manual' && !itemIds.length) {
    return 'No products have been selected for this section.';
  }

  return '';
}

function getUnsupportedSortNotice(type, mode, sort) {
  const supportedSorts = {
    products: mode === 'manual'
      ? ['default', 'name-asc', 'name-desc', 'price-asc', 'price-desc']
      : ['default', 'newest'],
    'product-categories': ['default', 'name-asc', 'name-desc'],
    services: ['default', 'name-asc', 'name-desc', 'price-asc', 'price-desc'],
    projects: ['default', 'featured'],
    'menu-categories': ['default', 'sort-order', 'name-asc', 'name-desc', 'price-asc', 'price-desc'],
    'menu-items': ['default', 'sort-order', 'name-asc', 'name-desc', 'price-asc', 'price-desc'],
    testimonials: ['default', 'name-asc', 'name-desc'],
  };

  if (supportedSorts[type]?.includes(sort)) return '';

  return `The “${sort}” sort is not supported by this public data source. Items are shown in the available default order.`;
}

async function fetchManualProducts(slug, itemIds) {
  const uniqueIds = [...new Set(itemIds)];
  const validIds = uniqueIds.filter((id) => /^[a-f\d]{24}$/i.test(id));
  const products = [];
  let missingCount = uniqueIds.length - validIds.length;
  let failedCount = 0;

  for (let offset = 0; offset < validIds.length; offset += 8) {
    const batch = await Promise.all(
      validIds.slice(offset, offset + 8).map(async (id) => {
        try {
          const result = await api(
            `/store/${slug}/products/${encodeURIComponent(id)}`,
            { auth: false }
          );
          return {
            product: isRecord(result?.product) ? result.product : null,
            failed: false,
          };
        } catch (error) {
          return {
            product: null,
            failed: error?.status !== 404,
          };
        }
      })
    );
    missingCount += batch.filter(({ product, failed }) => !product && !failed).length;
    failedCount += batch.filter(({ failed }) => failed).length;
    products.push(...batch.map(({ product }) => product));
  }

  return {
    items: products.filter(isRecord),
    missingCount,
    failedCount,
  };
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
      if (!id && target.split('?')[0].replace(/\/+$/, '') === '/booking') {
        const href = localPath(target, context);
        return href ? { kind: 'link', href } : null;
      }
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
  const text = textValue(settings.text) || textValue(settings.content);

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
          {text}
        </h2>
      );

    case 'text':
      return (
        <p
          className="whitespace-pre-line text-sm leading-7 md:text-base"
          style={style}
        >
          {text}
        </p>
      );

    case 'image': {
      const source = safeImageSource(settings.src || settings.url);
      return source ? (
        <img
          src={source}
          alt={textValue(settings.alt)}
          className="max-h-[600px] w-full rounded-[var(--store-radius)] object-cover"
          loading="lazy"
        />
      ) : null;
    }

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
          {textValue(settings.label) || 'Learn more'}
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
          {textValue(settings.label || settings.text)}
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
          {textValue(settings.label) || 'Learn more'}
        </Action>
      );

    case 'icon':
      return (
        <span className="text-3xl" aria-hidden="true">
          {textValue(settings.icon)}
        </span>
      );

    case 'video': {
      const source = safeImageSource(settings.url);
      return source ? (
        <video
          src={source}
          controls
          playsInline
          className="w-full rounded-[var(--store-radius)]"
        />
      ) : null;
    }

    default:
      return null;
  }
}

function getGridColumns(value, fallback = 3) {
  const columns = Number(value) || fallback;
  return Math.max(1, Math.min(4, Math.round(columns)));
}

function ProductGrid({ items, context, columns = 4 }) {
  if (!items.length) {
    return (
      <EmptyState
        title="Nothing to show just yet"
        description="New products will appear here as soon as they’re available."
      />
    );
  }

  return (
    <div className="storefront-configurable-grid grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9 md:grid-cols-3"
      style={{ '--store-grid-columns': getGridColumns(columns, 4) }}>
      {items.map((product) => {
        const imageSource = safeImageSource(product.images?.[0]);

        return (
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
              {imageSource ? (
                <img
                  src={imageSource}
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
        );
      })}
    </div>
  );
}

function ServiceGrid({ items, context, columns = 3 }) {
  if (!items.length) {
    return (
      <EmptyState
        title="Services coming soon"
        description="Available services and appointments will be listed here."
      />
    );
  }

  return (
    <div className="storefront-configurable-grid grid gap-4 sm:grid-cols-2 sm:gap-5"
      style={{ '--store-grid-columns': getGridColumns(columns) }}>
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
            <div className="min-w-0">
              <strong className="text-lg">
                {service.price === null || service.price === undefined
                  ? service.pricingDescription || 'Contact for pricing'
                  : naira(service.price)}
              </strong>
              {service.durationMinutes && (
                <p className="mt-1 text-xs text-muted">
                  {service.durationMinutes} minutes
                </p>
              )}
            </div>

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

function FeaturedMenu({ categories, context, limit = 6, columns = 3, sort = 'default' }) {
  const items = sortRecords(sortMenuCategories(categories, sort).flatMap((category) =>
    category.items.map((item) => ({
      ...item,
      categoryName: category.name,
    }))
  ), sort).slice(0, limit);

  if (!items.length) {
    return (
      <EmptyState
        title="Menu items coming soon"
        description="Published dishes and drinks will appear here."
      />
    );
  }


  return (
    <div className="storefront-configurable-grid grid gap-4 sm:grid-cols-2"
      style={{ '--store-grid-columns': getGridColumns(columns) }}>
      {items.map((item) => {
        const imageSource = safeImageSource(item.imageUrl || item.image);

        return (
          <article
            key={item._id || item.id || item.name}
            className="group min-w-0 overflow-hidden rounded-[var(--store-radius)] border"
            style={{ borderColor: context.theme.colors.border, background: context.theme.colors.background }}
          >
            {imageSource ? (
              <img
                src={imageSource}
                alt={textValue(item.name)}
                className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                loading="lazy"
              />
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center text-sm text-muted"
                style={{ background: context.theme.colors.surface }}>
                {textValue(item.categoryName)}
              </div>
            )}
            <div className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="break-words font-semibold">{textValue(item.name)}</h3>
                {typeof item.price === 'number' && Number.isFinite(item.price) && (
                  <strong className="shrink-0 text-sm">{naira(item.price)}</strong>
                )}
              </div>
              {textValue(item.description) && (
                <p className="mt-2 text-sm leading-6 text-muted">{textValue(item.description)}</p>
              )}
              <MenuOrderButton item={item} context={context} />
            </div>
          </article>
        );
      })}
    </div>
  );
}

function MenuOrderButton({ item, context }) {
  const itemId = String(item._id || item.id || '');

  const cartItem = context.cart?.items?.find(
    (entry) => String(entry.id) === itemId
  );

  if (
    context.businessType !== 'restaurant' ||
    !context.cart ||
    !context.biz.acceptingMenu ||
    !itemId
  ) {
    return null;
  }

  return (
    <div className="mt-4 flex items-center justify-between gap-3">
      <span className="text-xs text-muted">
        {cartItem ? `${cartItem.qty} in your order` : ''}
      </span>

      <button
        type="button"
        onClick={() => context.cart.add({
          id: itemId,
          name: textValue(item.name),
          price: item.price,
        })}
        className="min-h-10 rounded-[var(--store-button-radius)] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
        style={{ background: context.theme.colors.primary }}
      >
        {cartItem ? 'Add another' : 'Add to order'}
      </button>
    </div>
  );
}

function ProductCollections({ categories, context, columns = 3 }) {
  if (!categories.length) {
    return (
      <EmptyState
        title="Collections coming soon"
        description="Product categories will appear here once they’re ready."
      />
    );
  }

  return (
    <div className="storefront-configurable-grid grid gap-3 sm:grid-cols-2"
      style={{ '--store-grid-columns': getGridColumns(columns) }}>
      {categories.map((category) => (
        <Link
          key={category._id || category.id}
          to={`${context.storeBase}/products?category=${encodeURIComponent(category._id || category.id)}`}
          className="group flex min-h-28 items-end justify-between gap-4 rounded-[var(--store-radius)] border p-5 transition hover:-translate-y-0.5 hover:shadow-md sm:p-6"
          style={{ borderColor: context.theme.colors.border, background: context.theme.colors.surface }}
        >
          <span className="min-w-0 break-words text-lg font-semibold">{textValue(category.name)}</span>
          <ArrowUpRight className="h-5 w-5 shrink-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
        </Link>
      ))}
    </div>
  );
}

function TestimonialCards({ items, context, columns = 3, sort = 'default' }) {
  const testimonials = sortRecords(
    (Array.isArray(items) ? items : [])
      .filter(isRecord)
      .map((item) => ({
        id: textValue(item.id),
        quote: textValue(item.quote) || textValue(item.text) || textValue(item.content),
        name: textValue(item.name) || textValue(item.author),
        role: textValue(item.role),
      }))
      .filter((item) => item.quote),
    sort
  );

  if (!testimonials.length) {
    return (
      <EmptyState
        title="No testimonials yet"
        description="Published customer feedback will appear here when it’s added."
      />
    );
  }

  return (
    <div className="storefront-configurable-grid grid gap-4 md:grid-cols-2"
      style={{ '--store-grid-columns': getGridColumns(columns) }}>
      {testimonials.map((item, index) => (
        <figure
          key={item.id || `${item.name || 'testimonial'}-${index}`}
          className="flex min-w-0 flex-col rounded-[var(--store-radius)] border p-5 sm:p-6"
          style={{ borderColor: context.theme.colors.border, background: context.theme.colors.surface }}
        >
          <blockquote className="flex-1 whitespace-pre-line text-sm leading-7">
            “{item.quote}”
          </blockquote>
          {(item.name || item.role) && (
            <figcaption className="mt-5 border-t pt-4" style={{ borderColor: context.theme.colors.border }}>
              {item.name && <p className="font-semibold">{item.name}</p>}
              {item.role && <p className="mt-1 text-sm text-muted">{item.role}</p>}
            </figcaption>
          )}
        </figure>
      ))}
    </div>
  );
}

function MenuCategories({ categories, context, columns = 2, limit = 100, sort = 'default' }) {
  const orderedCategories = sortMenuCategories(categories, sort).slice(0, limit);

  if (!orderedCategories.length) {
    return (
      <EmptyState
        title="Our menu is being prepared"
        description="Please check back soon for dishes and drinks."
      />
    );
  }

  return (
    <div className="space-y-10 sm:space-y-14">
      {orderedCategories.map((category) => (
        <section key={category._id || category.id} className="min-w-0">
          <div className="mb-5 flex items-center gap-4">
            <h3 className="shrink-0 text-xl font-semibold sm:text-2xl">
              {textValue(category.name)}
            </h3>
            <span className="h-px flex-1" style={{ background: context.theme.colors.border }} />
          </div>

          {!category.items?.length ? (
            <p className="text-sm text-muted">Items will be added to this menu soon.</p>
          ) : (
            <div className="storefront-configurable-grid grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4"
              style={{ '--store-grid-columns': getGridColumns(columns, 2) }}>
              {category.items.map((item) => {
                const imageSource = safeImageSource(item.imageUrl || item.image);

                return (
                  <article
                    key={item._id || item.id}
                    className="flex min-w-0 gap-3 rounded-[var(--store-radius)] border p-3 sm:gap-4 sm:p-4"
                    style={{ borderColor: context.theme.colors.border, background: context.theme.colors.background }}
                  >
                    {imageSource && (
                      <img
                        src={imageSource}
                        alt={textValue(item.name)}
                        className="h-20 w-20 shrink-0 rounded-[calc(var(--store-radius)-4px)] object-cover sm:h-24 sm:w-24"
                        loading="lazy"
                      />
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <h4 className="break-words font-semibold">{textValue(item.name)}</h4>
                        <p className="shrink-0 text-sm font-semibold">
                          {typeof item.price === 'number' && Number.isFinite(item.price)
                            ? naira(item.price)
                            : ''}
                        </p>
                      </div>

                      {textValue(item.description) && (
                        <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted">
                          {textValue(item.description)}
                        </p>
                      )}

                      <MenuOrderButton item={item} context={context} />
                    </div>
                  </article>
                );
              })}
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
  const mode = source?.mode || 'all';
  const sort = source?.sort || 'default';
  const category = type === 'products'
    ? searchParams.get('category') || source.categoryId || ''
    : '';
  const itemIds = Array.isArray(source?.itemIds)
    ? [...new Set(source.itemIds.filter((id) => typeof id === 'string' && id.trim()).map((id) => id.trim()))]
    : [];
  const itemIdsKey = JSON.stringify(itemIds);
  const modeError = getUnsupportedModeReason(type, mode, itemIds, category);
  const sortNotice = getUnsupportedSortNotice(type, mode, sort);
  const orderingDisabled =
    (type === 'products' || type === 'product-categories') &&
    !context.biz.acceptingOrders;
  const manualProductSelection =
    type === 'products' &&
    mode === 'manual' &&
    !modeError &&
    !orderingDisabled;
  const requestLimit = type === 'projects' && mode === 'featured'
    ? 100
    : limit;
  const manualRequestKey = `${context.slug}:${itemIdsKey}`;
  const [manualRequest, setManualRequest] = useState({
    key: '',
    data: null,
    loading: false,
    error: null,
  });

  useEffect(() => {
    if (!manualProductSelection) return undefined;

    let active = true;
    setManualRequest({
      key: manualRequestKey,
      data: null,
      loading: true,
      error: null,
    });

    fetchManualProducts(context.slug, JSON.parse(itemIdsKey))
      .then((result) => {
        if (active) {
          setManualRequest({
            key: manualRequestKey,
            data: result,
            loading: false,
            error: null,
          });
        }
      })
      .catch((error) => {
        if (active) {
          setManualRequest({
            key: manualRequestKey,
            data: null,
            loading: false,
            error,
          });
        }
      });

    return () => {
      active = false;
    };
  }, [manualProductSelection, manualRequestKey, context.slug, itemIdsKey]);

  const endpoint = useMemo(() => {
    if (modeError || orderingDisabled || manualProductSelection) return '';

    switch (type) {
      case 'products': {
        const params = new URLSearchParams({ limit: String(requestLimit) });
        if (category) params.set('category', category);
        return `/store/${context.slug}/products?${params}`;
      }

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
  }, [
    type,
    context.slug,
    requestLimit,
    category,
    modeError,
    orderingDisabled,
    manualProductSelection,
  ]);

  const apiResult = useApi(
    () => endpoint ? api(endpoint, { auth: false }) : Promise.resolve(null),
    [endpoint]
  );
  const isManualRequestCurrent = manualRequest.key === manualRequestKey;
  const data = manualProductSelection
    ? (isManualRequestCurrent ? manualRequest.data : null)
    : apiResult.data;
  const loading = manualProductSelection
    ? !isManualRequestCurrent || manualRequest.loading
    : apiResult.loading;
  const error = manualProductSelection
    ? (isManualRequestCurrent ? manualRequest.error : null)
    : apiResult.error;

  if (orderingDisabled) {
    return <p className="text-sm text-muted">Product shopping is not available right now.</p>;
  }
  if (type === 'services' && !context.biz.acceptingServices) {
    return <p className="text-sm text-muted">Service bookings are not available right now.</p>;
  }
  if ((type === 'menu-categories' || type === 'menu-items') && !context.biz.acceptingMenu) {
    return <p className="text-sm text-muted">The menu is not available right now.</p>;
  }
  if (modeError) {
    return (
      <EmptyState
        title="This content selection is unavailable"
        description={modeError}
      />
    );
  }
  if (type === 'testimonials') {
    const configuredItems = Array.isArray(section.settings?.items)
      ? section.settings.items
      : Array.isArray(section.settings?.testimonials)
        ? section.settings.testimonials
        : [];
    const items = mode === 'published'
      ? configuredItems.filter((item) => isRecord(item) && item.published !== false)
      : configuredItems;

    return withDataSourceNotice(
      <TestimonialCards
        items={items}
        context={context}
        columns={section.settings?.columns}
        sort={sort}
      />,
      sortNotice
    );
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
    const fetchedItems = Array.isArray(data?.items) ? data.items.filter(isRecord) : [];
    const products = sort === 'default' || sort === 'newest'
      ? fetchedItems
      : sortRecords(fetchedItems, sort);
    const visibleProducts = products
      .filter((item) => !category || String(item.category) === category)
      .slice(0, limit);
    const manualSelectionNotice = manualProductSelection && data?.missingCount
      ? `${data.missingCount} selected product${data.missingCount === 1 ? ' is' : 's are'} no longer available.`
      : '';
    const manualFailureNotice = manualProductSelection && data?.failedCount
      ? `${data.failedCount} selected product${data.failedCount === 1 ? ' could not' : 's could not'} be loaded.`
      : '';

    return withDataSourceNotice((
      <>
        {category && (
          <Link
            to={`${context.storeBase}/products`}
            className="mb-4 inline-block text-sm underline"
          >
            View all products
          </Link>
        )}
        <ProductGrid
          items={visibleProducts}
          context={context}
          columns={section.settings?.columns}
        />
      </>
    ), [sortNotice, manualSelectionNotice, manualFailureNotice].filter(Boolean).join(' '));
  }

  if (type === 'product-categories') {
    const categories = sortRecords(
      Array.isArray(data?.categories) ? data.categories.filter(isRecord) : [],
      sort,
      (item) => item.name
    ).slice(0, limit);

    if (section.type === 'product-collection') {
      return withDataSourceNotice(
        <ProductCollections
          categories={categories}
          context={context}
          columns={section.settings?.columns}
        />,
        sortNotice
      );
    }

    if (!categories.length) {
      return withDataSourceNotice((
        <EmptyState
          title="Collections coming soon"
          description="Product categories will appear here once they’re ready."
        />
      ), sortNotice);
    }

    return withDataSourceNotice((
      <div className="flex flex-wrap gap-3">
        {categories.map((category) => (
          <Link
            key={category._id}
            to={`${context.storeBase}/products?category=${category._id}`}
            className="inline-flex min-h-11 items-center rounded-full border px-5 py-2.5 text-sm font-medium transition hover:-translate-y-0.5 hover:shadow-sm"
            style={{ borderColor: context.theme.colors.border, background: context.theme.colors.background }}
          >
            {textValue(category.name)}
          </Link>
        ))}
      </div>
    ), sortNotice);
  }

  if (type === 'services') {
    const services = sortRecords(
      Array.isArray(data?.items) ? data.items.filter(isRecord) : [],
      sort
    ).slice(0, limit);

    return withDataSourceNotice((
      <ServiceGrid
        items={services}
        context={context}
        columns={section.settings?.columns}
      />
    ), sortNotice);
  }

  if (type === 'menu-categories' || type === 'menu-items') {
    const categories = Array.isArray(data?.categories)
      ? data.categories.filter(isRecord)
      : [];

    if (section.type === 'featured-menu') {
      return withDataSourceNotice(
        <FeaturedMenu
          categories={categories}
          context={context}
          limit={limit}
          columns={section.settings?.columns}
          sort={sort}
        />,
        sortNotice
      );
    }

    return withDataSourceNotice((
      <MenuCategories
        categories={categories}
        context={context}
        columns={section.settings?.columns}
        limit={limit}
        sort={sort}
      />
    ), sortNotice);
  }

  if (type === 'projects') {
    const fetchedProjects = Array.isArray(data?.items)
      ? data.items.filter(isRecord)
      : [];
    const projects = fetchedProjects
      .filter((project) => mode !== 'featured' || project.featured === true)
      .slice(0, limit);

    if (!projects.length) {
      return withDataSourceNotice((
        <EmptyState
          title={mode === 'featured' ? 'No featured projects yet' : 'No projects to show yet'}
          description={mode === 'featured'
            ? 'Featured published projects will appear here when available.'
            : 'Published portfolio projects will appear here.'}
        />
      ), sortNotice);
    }

    return withDataSourceNotice((
      <div className="storefront-configurable-grid grid gap-4 sm:grid-cols-2 sm:gap-5"
        style={{ '--store-grid-columns': getGridColumns(section.settings?.columns) }}>
        {projects.map((project) => {
          const coverImage = safeImageSource(project.coverImage);

          return (
            <article
              key={project.id}
              className="group min-w-0 overflow-hidden rounded-[var(--store-radius)] border"
              style={{ borderColor: context.theme.colors.border, background: context.theme.colors.background }}
            >
              {coverImage && (
                <img
                  src={coverImage}
                  alt={textValue(project.title)}
                  className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                  loading="lazy"
                />
              )}

              <div className="p-4">
                <h3 className="break-words text-lg font-semibold">{textValue(project.title)}</h3>

                {textValue(project.summary) && (
                  <p className="mt-2 text-sm text-muted">
                    {textValue(project.summary)}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    ), sortNotice);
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

function SectionHeader({ heading, description }) {
  if (!heading && !description) return null;

  return (
    <header>
      {heading && (
        <h2 className="break-words text-2xl font-bold tracking-tight sm:text-3xl"
          style={{ fontFamily: 'var(--store-heading-font)', fontWeight: 'var(--store-heading-weight)' }}>
          {heading}
        </h2>
      )}
      {description && (
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{description}</p>
      )}
    </header>
  );
}

function safeImageSource(value) {
  if (typeof value !== 'string') return '';

  const input = value.trim();
  if (input.startsWith('/') && !input.startsWith('//')) return input;

  try {
    const url = new URL(input);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function ContactDetails({ context, settings }) {
  const rawContact = {
    ...context.contact,
    email: context.contact.email || settings.email || '',
    phone: context.contact.phone || settings.phone || '',
    whatsapp: context.contact.whatsapp || settings.whatsapp || '',
    address: context.contact.address || settings.address || '',
    city: context.contact.city || settings.city || '',
    country: context.contact.country || settings.country || '',
  };
  const contact = Object.fromEntries(
    Object.entries(rawContact).map(([key, value]) => [key, String(value || '').trim()])
  );
  const address = [contact.address, contact.city, contact.country]
    .filter(Boolean)
    .join(', ');
  const hours = Array.isArray(context.biz.weeklyHours) && context.biz.weeklyHours.length
    ? context.biz.weeklyHours
    : Array.isArray(settings.openingHours) ? settings.openingHours : [];
  const validHours = hours.filter((entry) => entry && typeof entry === 'object');
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const phoneNumber = contact.phone.replace(/[^\d+]/g, '');
  const phoneIsValid = /^\+?\d+$/.test(phoneNumber);
  const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email);
  const whatsappNumber = contact.whatsapp.replace(/\D/g, '');
  const entries = [
    phoneIsValid && {
      label: 'Phone',
      value: contact.phone,
      href: `tel:${phoneNumber}`,
    },
    emailIsValid && {
      label: 'Email',
      value: contact.email,
      href: `mailto:${contact.email}`,
    },
    whatsappNumber && {
      label: 'WhatsApp',
      value: contact.whatsapp,
      href: `https://wa.me/${whatsappNumber}`,
    },
  ].filter(Boolean);

  if (!address && !entries.length && !validHours.length) {
    return (
      <EmptyState
        title="Contact details haven’t been added yet"
        description="The business can add its location, contact methods and opening hours in its storefront settings."
      />
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {(address || entries.length > 0) && (
        <div className="space-y-4 rounded-[var(--store-radius)] border p-5 sm:p-6"
          style={{ borderColor: context.theme.colors.border, background: context.theme.colors.surface }}>
          {address && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-[.14em] text-muted">Visit us</p>
              <p className="mt-2 whitespace-pre-line text-sm leading-6">{address}</p>
            </div>
          )}
          {entries.length > 0 && (
            <div className="grid gap-3">
              {entries.map((entry) => (
                <div key={entry.label}>
                  <p className="text-xs font-semibold uppercase tracking-[.14em] text-muted">{entry.label}</p>
                  <a className="mt-1 inline-block break-all text-sm font-medium underline underline-offset-4"
                    href={entry.href}
                    target={entry.href.startsWith('https:') ? '_blank' : undefined}
                    rel={entry.href.startsWith('https:') ? 'noopener noreferrer' : undefined}>
                    {entry.value}
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {validHours.length > 0 && (
        <div className="rounded-[var(--store-radius)] border p-5 sm:p-6"
          style={{ borderColor: context.theme.colors.border, background: context.theme.colors.surface }}>
          <h3 className="font-semibold">Opening hours</h3>
          <dl className="mt-4 space-y-3">
            {validHours.map((entry, index) => (
              <div key={`${entry.dayOfWeek ?? 'day'}-${index}`} className="flex items-start justify-between gap-4 text-sm">
                <dt>{dayNames[entry.dayOfWeek] || 'Day'}</dt>
                <dd className="text-right text-muted">
                  {entry.closed ? 'Closed' : [entry.open, entry.close].filter(Boolean).join(' – ')}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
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
    (type.includes('reservation') && !context.capabilities.tableReservations) ||
    (type === 'booking-cta' && !context.capabilities.serviceBookings) ||
    (type === 'portfolio-grid' && !context.capabilities.portfolio)
  ) {
    return null;
  }

  const heading = textValue(settings.heading) || textValue(settings.title);
  const description = textValue(settings.description) || textValue(settings.subtitle);
  const textContent = textValue(settings.content) || textValue(settings.body) ||
    (type === 'rich-text' ? textValue(context.biz.description) : '');

  const blocks = (section.blocks || []).filter(
    (block) => block.enabled !== false
  );

  const sectionContent = section.dataSource ? (
    <DataSection section={section} context={context} />
  ) : (
    <div className="space-y-5">
      {['rich-text', 'custom-content'].includes(type) && textContent && (
        <p className="whitespace-pre-line text-sm leading-7 md:text-base">
          {textContent}
        </p>
      )}
      {blocks.map((block) => (
        <Block
          key={block.id}
          block={block}
          context={context}
          color={context.color}
          theme={context.theme}
        />
      ))}
      {!blocks.length && !textContent && type !== 'image-text' && (
        <EmptyState
          title="This section has no content yet"
          description="Add section content in the storefront editor."
        />
      )}
    </div>
  );

  if (type === 'announcement') {
    const text = textValue(settings.text) || textValue(settings.heading) || textValue(settings.content);
    if (!text) {
      return <EmptyState title="Announcement has no content yet" />;
    }

    return (
      <div
        className="px-4 py-3 text-center text-sm font-medium"
        style={{ background: context.theme.colors.surface }}
      >
        {text}
      </div>
    );
  }

  if (type === 'hero') {
    const image = safeImageSource(settings.image || settings.backgroundImage || '');
    const primary = isRecord(settings.primaryAction) ? settings.primaryAction : {};
    const secondary = isRecord(settings.secondaryAction) ? settings.secondaryAction : {};
    const primaryLabel = textValue(primary.label);
    const secondaryLabel = textValue(secondary.label);
    const eyebrow = textValue(settings.eyebrow);
    const alignment = settings.alignment === 'center'
      ? 'items-center text-center'
      : settings.alignment === 'right'
        ? 'items-end text-right'
        : 'items-start text-left';

    return (
      <section
        className={`storefront-hero storefront-hero--${context.businessType}${image ? ' storefront-hero--image' : ''} relative isolate flex min-h-[360px] items-center overflow-hidden px-5 py-12 sm:min-h-[420px] sm:px-8 sm:py-16 md:px-12 lg:min-h-[480px]`}
        style={{
          borderRadius: 'var(--store-radius)',
          background: context.theme.colors.surface,
          color: image ? '#fff' : context.theme.colors.text,
          borderColor: context.theme.colors.accent,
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
          {eyebrow && (
            <p
              className="text-xs font-semibold uppercase tracking-[.2em] opacity-80 sm:tracking-[.24em]"
              style={{ color: image ? '#fff' : context.theme.colors.secondary }}
            >
              {eyebrow}
            </p>
          )}

          <h1 className="max-w-full break-words text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl"
            style={{ fontFamily: 'var(--store-heading-font)', fontWeight: 'var(--store-heading-weight)' }}>
            {heading || textValue(context.biz.name)}
          </h1>

          {description && (
            <p className="max-w-2xl text-sm leading-7 opacity-90 sm:text-base">
              {description}
            </p>
          )}

          <div className={`flex w-full flex-col gap-3 pt-1 sm:w-auto sm:flex-row ${settings.alignment === 'center' ? 'sm:justify-center' : settings.alignment === 'right' ? 'sm:justify-end' : ''}`}>
            {primaryLabel && (
              <Action
                action={primary}
                context={context}
                color={context.color}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[var(--store-button-radius)] px-6 py-3 text-sm font-semibold shadow-sm transition hover:-translate-y-0.5 sm:w-auto"
              >
                {primaryLabel}
              </Action>
            )}

            {secondaryLabel && (
              <Action
                action={secondary}
                context={context}
                color={context.color}
                variant="secondary"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[var(--store-button-radius)] border px-6 py-3 text-sm font-semibold transition hover:-translate-y-0.5 sm:w-auto"
              >
                {secondaryLabel}
              </Action>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (type === 'image-text') {
    const image = safeImageSource(settings.image || '');
    const imageFirst = settings.imagePosition !== 'right';
    const imageTextDescription = description || context.biz.description || '';

    return (
      <section className={image ? 'grid min-w-0 items-center gap-6 sm:gap-10 md:grid-cols-2' : 'min-w-0'}>
        {image && (
          <img
            src={image}
            alt={textValue(settings.imageAlt) || heading}
            className={`aspect-[4/3] max-h-[560px] w-full rounded-[var(--store-radius)] object-cover md:aspect-[5/4] ${imageFirst ? '' : 'md:order-2'}`}
            loading="lazy"
          />
        )}

        <div className="min-w-0 space-y-4">
          {heading && <h2 className="break-words text-2xl font-bold tracking-tight sm:text-3xl"
            style={{ fontFamily: 'var(--store-heading-font)', fontWeight: 'var(--store-heading-weight)' }}>{heading}</h2>}

          {imageTextDescription && (
            <p className="whitespace-pre-line text-sm leading-7 text-muted">
              {imageTextDescription}
            </p>
          )}

          {!image && !imageTextDescription && !blocks.length ? (
            <EmptyState title="Section content hasn’t been added"
              description="Add a business introduction or image in the storefront editor." />
          ) : sectionContent}
        </div>
      </section>
    );
  }

  if (type === 'benefits') {
    const items = (Array.isArray(settings.items) ? settings.items : [])
      .filter(isRecord)
      .map((item) => ({
        id: textValue(item.id),
        title: textValue(item.title),
        description: textValue(item.description),
        icon: textValue(item.icon),
      }))
      .filter((item) => item.title || item.description);

    return (
      <section className="min-w-0 space-y-5">
        <SectionHeader heading={heading} description={description} />
        {items.length ? (
          <div className="storefront-configurable-grid grid gap-3 sm:grid-cols-2"
            style={{ '--store-grid-columns': getGridColumns(settings.columns) }}>
            {items.map((item, index) => (
              <article key={item.id || `${item.title || 'benefit'}-${index}`}
                className="rounded-[var(--store-radius)] border p-5 sm:p-6"
                style={{ borderColor: context.theme.colors.border, background: context.theme.colors.surface }}>
                {item.icon && <p className="text-2xl" aria-hidden="true">{item.icon}</p>}
                {item.title && <h3 className="mt-2 font-semibold">{item.title}</h3>}
                {item.description && <p className="mt-2 text-sm leading-6 text-muted">{item.description}</p>}
              </article>
            ))}
          </div>
        ) : (
          <EmptyState title="No benefits have been added"
            description="Add verified business benefits in the storefront editor." />
        )}
      </section>
    );
  }

  if (type === 'testimonials') {
    const items = Array.isArray(settings.items)
      ? settings.items
      : Array.isArray(settings.testimonials)
        ? settings.testimonials
        : [];

    return (
      <section className="min-w-0 space-y-5">
        <SectionHeader heading={heading} description={description} />
        <TestimonialCards
          items={items}
          context={context}
          columns={settings.columns}
          sort={textValue(settings.sort) || 'default'}
        />
      </section>
    );
  }

  if (type === 'faq') {
    const items = (Array.isArray(settings.items) ? settings.items : [])
      .filter(isRecord)
      .map((item) => ({
        id: textValue(item.id),
        question: textValue(item.question) || textValue(item.title),
        answer: textValue(item.answer) || textValue(item.description),
      }))
      .filter((item) => item.question && item.answer);

    return (
      <section className="min-w-0 space-y-5">
        <SectionHeader heading={heading} description={description} />
        {items.length ? (
          <div className="divide-y rounded-[var(--store-radius)] border px-5"
            style={{ borderColor: context.theme.colors.border }}>
            {items.map((item, index) => (
              <details key={item.id || `${item.question}-${index}`} className="py-4">
                <summary className="cursor-pointer font-semibold">
                  {item.question}
                </summary>
                <p className="mt-3 whitespace-pre-line text-sm leading-7 text-muted">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        ) : (
          <EmptyState title="No questions have been added"
            description="Add frequently asked questions in the storefront editor." />
        )}
      </section>
    );
  }

  if (type === 'pricing') {
    const plans = (Array.isArray(settings.plans) ? settings.plans : Array.isArray(settings.items) ? settings.items : [])
      .filter(isRecord)
      .map((plan) => {
        const features = (Array.isArray(plan.features) ? plan.features : [])
          .map((feature) => typeof feature === 'string'
            ? textValue(feature)
            : isRecord(feature)
              ? textValue(feature.label) || textValue(feature.name)
              : '')
          .filter(Boolean);

        return {
          id: textValue(plan.id),
          name: textValue(plan.name) || textValue(plan.title),
          price: typeof plan.price === 'number' && Number.isFinite(plan.price)
            ? naira(plan.price)
            : textValue(plan.price) || textValue(plan.priceDescription),
          billingPeriod: textValue(plan.billingPeriod),
          description: textValue(plan.description),
          features,
          action: isRecord(plan.action)
            ? {
                type: textValue(plan.action.type),
                target: textValue(plan.action.target),
                label: textValue(plan.action.label),
              }
            : null,
        };
      })
      .filter((plan) => plan.name);

    return (
      <section className="min-w-0 space-y-5">
        <SectionHeader heading={heading} description={description} />
        {plans.length ? (
          <div className="storefront-configurable-grid grid gap-4 md:grid-cols-2"
            style={{ '--store-grid-columns': getGridColumns(settings.columns) }}>
            {plans.map((plan, index) => (
              <article key={plan.id || `${plan.name}-${index}`}
                className="flex min-w-0 flex-col rounded-[var(--store-radius)] border p-5 sm:p-6"
                style={{ borderColor: context.theme.colors.border, background: context.theme.colors.surface }}
              >
                <h3 className="text-lg font-semibold">{plan.name}</h3>
                {plan.price && <p className="mt-3 text-2xl font-bold">{plan.price}</p>}
                {plan.billingPeriod && <p className="mt-1 text-sm text-muted">{plan.billingPeriod}</p>}
                {plan.description && <p className="mt-3 text-sm leading-6 text-muted">{plan.description}</p>}
                {plan.features.length > 0 && (
                  <ul className="mt-5 flex-1 space-y-2 text-sm">
                    {plan.features.map((feature, featureIndex) => (
                      <li key={`${index}-${featureIndex}`} className="flex gap-2">
                        <span style={{ color: context.color }} aria-hidden="true">✓</span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {plan.action?.label && (
                  <div className="mt-5">
                    <Action action={plan.action} context={context} color={context.color}>
                      {plan.action.label}
                    </Action>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <EmptyState title="Pricing hasn’t been added"
            description="Add current prices or packages in the storefront editor." />
        )}
      </section>
    );
  }

  if (type === 'contact-details') {
    return (
      <section className="min-w-0 space-y-5">
        <SectionHeader heading={heading} description={description} />
        <ContactDetails context={context} settings={settings} />
      </section>
    );
  }

  if (type === 'map') {
    const address = [
      context.contact.address || settings.address,
      context.contact.city || settings.city,
      context.contact.country || settings.country,
    ]
      .filter(Boolean)
      .join(', ');

    return (
      <section className="min-w-0 space-y-5">
        <SectionHeader heading={heading} description={description} />
        {address ? (
          <div className="flex flex-col gap-4 rounded-[var(--store-radius)] border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
            style={{ borderColor: context.theme.colors.border, background: context.theme.colors.surface }}>
            <p className="whitespace-pre-line text-sm leading-6">{address}</p>
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
              target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[var(--store-button-radius)] px-5 py-2 text-sm font-semibold text-white"
              style={{ background: context.color }}>
              Get directions <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        ) : (
          <EmptyState title="Location not available"
            description="A business address has not been added to the storefront." />
        )}
      </section>
    );
  }

  if (type === 'newsletter') {
    const hasContactEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(context.contact.email);

    return (
      <section className="min-w-0 space-y-5">
        <SectionHeader heading={heading} description={description} />
        <EmptyState
          title="Newsletter signup isn’t available"
          description={hasContactEmail
            ? <>There is no mailing-list signup configured. Contact the business at{' '}
                <a className="font-semibold underline" href={`mailto:${context.contact.email}`}>
                  {context.contact.email}
                </a>.
              </>
            : 'There is no mailing-list signup configured for this storefront.'}
        />
      </section>
    );
  }

  if (type === 'image-gallery') {
    const images = (Array.isArray(settings.images) ? settings.images : [])
      .map((image) => typeof image === 'string'
        ? { src: image }
        : { ...image, src: image?.src || image?.url || image?.image })
      .filter((image) => safeImageSource(image.src));

    return (
      <section className="min-w-0 space-y-5">
        <SectionHeader heading={heading} description={description} />
        {images.length ? (
          <div className="storefront-configurable-grid grid grid-cols-2 gap-3 sm:grid-cols-3"
            style={{ '--store-grid-columns': getGridColumns(settings.columns, 4) }}>
            {images.map((image, index) => {
              const alt = textValue(image.alt);
              const caption = textValue(image.caption);

              return (
                <figure key={image.id || `${image.src}-${index}`}
                  className="overflow-hidden rounded-[var(--store-radius)]"
                  style={{ background: context.theme.colors.surface }}>
                  <img src={safeImageSource(image.src)} alt={alt}
                    className="aspect-square h-full w-full object-cover transition duration-500 hover:scale-[1.03]"
                    loading="lazy" />
                  {caption && <figcaption className="p-3 text-sm text-muted">{caption}</figcaption>}
                </figure>
              );
            })}
          </div>
        ) : (
          <EmptyState title="No gallery images yet"
            description="Uploaded storefront images will appear here." />
        )}
      </section>
    );
  }

  if (type === 'social-gallery') {
    const images = (Array.isArray(settings.images) ? settings.images : [])
      .map((image) => typeof image === 'string'
        ? { src: image }
        : { ...image, src: image?.src || image?.url || image?.image })
      .filter((image) => safeImageSource(image.src));
    const configuredLinks = context.storefront.socialLinks?.length
      ? context.storefront.socialLinks
      : Array.isArray(context.biz.socialLinks) ? context.biz.socialLinks : [];
    const links = configuredLinks
      .filter((item) => typeof item === 'string' || (item && typeof item === 'object'))
      .map((item) => ({
        platform: typeof item === 'string'
          ? 'Social'
          : textValue(item.platform) || textValue(item.name) || 'Social',
        url: externalUrl(typeof item === 'string' ? item : item.url || item.href || item.link),
      }))
      .filter((item) => item.url);

    return (
      <section className="min-w-0 space-y-5">
        <SectionHeader heading={heading} description={description} />
        {images.length ? (
          <div className="storefront-configurable-grid grid grid-cols-2 gap-3 sm:grid-cols-3"
            style={{ '--store-grid-columns': getGridColumns(settings.columns, 4) }}>
            {images.map((image, index) => {
              const href = externalUrl(image.href || image.link || '');
              const alt = textValue(image.alt);
              const caption = textValue(image.caption);
              const content = (
                <img src={safeImageSource(image.src)} alt={alt}
                  className="aspect-square w-full rounded-[var(--store-radius)] object-cover transition duration-500 hover:scale-[1.03]"
                  loading="lazy" />
              );
              return (
                <figure key={image.id || `${image.src}-${index}`} className="overflow-hidden">
                  {href
                    ? <a href={href} target="_blank" rel="noopener noreferrer">{content}</a>
                    : content}
                  {caption && <figcaption className="p-2 text-sm text-muted">{caption}</figcaption>}
                </figure>
              );
            })}
          </div>
        ) : links.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {links.map((item) => (
              <a key={`${item.platform}-${item.url}`} href={item.url} target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-20 items-center justify-between gap-3 rounded-[var(--store-radius)] border p-4 font-medium transition hover:-translate-y-0.5 hover:shadow-sm"
                style={{ borderColor: context.theme.colors.border, background: context.theme.colors.surface }}>
                <span className="capitalize">{item.platform}</span>
                <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            ))}
          </div>
        ) : (
          <EmptyState title="Social profiles haven’t been added"
            description="Configured business social links will appear here." />
        )}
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

export function StorefrontV5({
  pageSlug = 'home',
  biz: suppliedBiz,
  storefront: suppliedStorefront,
  slug: suppliedSlug,
  storeBase: suppliedStoreBase,
  cart: suppliedCart,
  openCart: suppliedOpenCart,
}) {
  const outlet = useOutletContext() || {};
  const biz = suppliedBiz ?? outlet.biz ?? {};
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const rawStorefront = useMemo(
    () => suppliedStorefront ?? biz.storefront?.config ?? biz.storefront ?? {},
    [suppliedStorefront, biz.storefront]
  );
  const templateId = rawStorefront.templateId || biz.storefront?.templateId || '';
  const template = useMemo(
    () => getStorefrontTemplate(templateId),
    [templateId]
  );

  const storefront = useMemo(
    () => {
      const savedTheme = rawStorefront.theme || {};
      const templateTheme = template?.theme || {};
      const savedLayout = rawStorefront.layout || {};
      const templateLayout = template?.layout || {};
      const savedNavigation = rawStorefront.navigation || {};

      return normalizeStorefrontV5({
        ...rawStorefront,
        templateId,
        theme: {
          colors: { ...templateTheme.colors, ...savedTheme.colors },
          typography: { ...templateTheme.typography, ...savedTheme.typography },
          tokens: { ...templateTheme.tokens, ...savedTheme.tokens },
        },
        layout: {
          ...templateLayout,
          ...savedLayout,
          header: {
            ...templateLayout.header,
            ...savedLayout.header,
            settings: {
              ...templateLayout.header?.settings,
              ...savedLayout.header?.settings,
            },
          },
          footer: {
            ...templateLayout.footer,
            ...savedLayout.footer,
            settings: {
              ...templateLayout.footer?.settings,
              ...savedLayout.footer?.settings,
            },
          },
        },
        navigation: {
          ...savedNavigation,
          primary: Array.isArray(savedNavigation.primary)
            ? savedNavigation.primary
            : template?.navigation || [],
        },
      });
    },
    [biz.storefront, rawStorefront, template, templateId]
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
  const storeBase =
    suppliedStoreBase ?? outlet.storeBase ?? `/store/${biz.slug || ''}`;

  const capabilities = getBusinessCapabilitiesV5(biz.businessType);
  const businessType = normalizeBusinessType(biz.businessType);
  const contact = {
    ...storefront.contact,
    email: storefront.contact.email || biz.email || '',
    phone: storefront.contact.phone || biz.phone || '',
    whatsapp: storefront.contact.whatsapp || biz.whatsapp || '',
    address: storefront.contact.address || biz.address || '',
    city: storefront.contact.city || biz.city || '',
    country: storefront.contact.country || biz.country || '',
  };
  const headerVariant = storefront.layout.header.variant;
  const footerVariant = storefront.layout.footer.variant;

  const context = {
    biz,
    slug: suppliedSlug ?? outlet.slug ?? biz.slug,
    storeBase,
    color,
    theme,
    businessType,
    capabilities,
    contact,
    cart: suppliedCart !== undefined ? suppliedCart : outlet.cart,
    openCart: suppliedOpenCart !== undefined ? suppliedOpenCart : outlet.openCart,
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
  const logoSource = safeImageSource(storefront.identity.logo);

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
      data-zuno-storefront-template={storefront.templateId || 'custom'}
      data-zuno-business-type={businessType}
      style={{
        background: theme.colors.background,
        color: theme.colors.text,
        fontFamily: `${theme.typography.bodyFont}, sans-serif`,
        fontWeight: theme.typography.bodyWeight,
        '--store-radius': radius,
        '--store-button-radius': buttonRadius,
        '--store-primary': color,
        '--store-accent': theme.colors.accent,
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
        }
        @media (min-width: 1024px) {
          [data-zuno-storefront-version="5"] .storefront-configurable-grid {
            grid-template-columns: repeat(var(--store-grid-columns, 3), minmax(0, 1fr));
          }
        }
        [data-zuno-storefront-version="5"] .storefront-hero--product:not(.storefront-hero--image) {
          border-bottom: 4px solid var(--store-accent);
        }
        [data-zuno-storefront-version="5"] .storefront-hero--restaurant:not(.storefront-hero--image) {
          border-bottom: 5px solid var(--store-accent);
          box-shadow: inset 0 -90px 120px -120px var(--store-accent);
        }
        [data-zuno-storefront-version="5"] .storefront-hero--service:not(.storefront-hero--image) {
          border-left: 5px solid var(--store-accent);
        }
        [data-zuno-storefront-version="5"] .storefront-hero--hybrid:not(.storefront-hero--image) {
          border: 1px solid var(--store-border);
          box-shadow: inset 0 -100px 140px -140px var(--store-primary);
        }
        [data-zuno-storefront-version="5"] header[data-zuno-header-variant="restaurant"] .storefront-header-inner {
          min-height: 76px;
        }
        [data-zuno-storefront-version="5"] header[data-zuno-header-variant="restaurant"] nav a {
          letter-spacing: .04em;
        }
        [data-zuno-storefront-version="5"] footer[data-zuno-footer-variant="restaurant"] > div {
          justify-content: center;
          text-align: center;
        }
        [data-zuno-storefront-version="5"] footer[data-zuno-footer-variant="editorial"] {
          border-top-width: 2px;
        }`}
      </style>
      <header
        data-zuno-header-variant={headerVariant}
        className={`${headerVariant === 'minimal' ? 'relative' : 'sticky top-0 z-30'} border-b backdrop-blur-md`}
        style={{ borderColor: theme.colors.border, background: `${theme.colors.background}F2` }}
      >
        <div className="storefront-header-inner mx-auto flex min-h-16 max-w-[var(--store-content-width)] items-center justify-between gap-3 px-4 sm:gap-6 sm:px-6">
          <Link
            to={storeBase || '/'}
            className="flex min-w-0 items-center gap-2 font-semibold sm:gap-3"
            onClick={() => setMobileNavOpen(false)}
          >
            {logoSource && (
              <img
                src={logoSource}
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

            {context.cart && (
  context.capabilities.productCommerce ||
  (context.businessType === 'restaurant' && context.biz.acceptingMenu)
)&& (
              <button
                type="button"
                onClick={context.openCart}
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
            {context.cart && (
  context.capabilities.productCommerce ||
  (context.businessType === 'restaurant' && context.biz.acceptingMenu)
) && (
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  context.openCart();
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
        data-zuno-footer-variant={footerVariant}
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