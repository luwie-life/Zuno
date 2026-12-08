
/**
 * ZUNO DIGITAL STORE V5
 *
 * Single source of truth for:
 * - Store configuration
 * - Theme and design tokens
 * - Pages, sections and blocks
 * - Navigation and layout
 * - Dynamic data sources
 * - Business capabilities
 * - SEO and publishing
 *
 * No frontend or backend dependencies.
 */

export const STOREFRONT_VERSION = 5;

export const BUSINESS_TYPES = Object.freeze([
  'product',
  'service',
  'restaurant',
  'hybrid',
]);

export const BUSINESS_CAPABILITIES = Object.freeze({
  product: Object.freeze({
    products: true,
    productCommerce: true,
    services: false,
    serviceBookings: false,
    portfolio: false,
    menu: false,
    foodOrdering: false,
    tableReservations: false,
  }),

  service: Object.freeze({
    products: false,
    productCommerce: false,
    services: true,
    serviceBookings: true,
    portfolio: true,
    menu: false,
    foodOrdering: false,
    tableReservations: false,
  }),

  restaurant: Object.freeze({
    products: false,
    productCommerce: false,
    services: false,
    serviceBookings: false,
    portfolio: false,
    menu: true,
    foodOrdering: true,
    tableReservations: true,
  }),

  hybrid: Object.freeze({
    products: true,
    productCommerce: true,
    services: true,
    serviceBookings: true,
    portfolio: true,
    menu: true,
    foodOrdering: true,
    tableReservations: true,
  }),
});

export const SECTION_TYPES = Object.freeze([
  'announcement',
  'hero',
  'rich-text',
  'image-text',
  'image-gallery',
  'featured-products',
  'product-collection',
  'featured-services',
  'service-list',
  'portfolio-grid',
  'menu-categories',
  'featured-menu',
  'booking-cta',
  'reservation-cta',
  'testimonials',
  'faq',
  'benefits',
  'pricing',
  'contact-details',
  'map',
  'newsletter',
  'social-gallery',
  'call-to-action',
  'custom-content',
]);

export const BLOCK_TYPES = Object.freeze([
  'heading',
  'text',
  'image',
  'button',
  'icon',
  'divider',
  'spacer',
  'video',
  'badge',
  'link',
]);

export const DATA_SOURCE_TYPES = Object.freeze([
  'products',
  'product-categories',
  'services',
  'projects',
  'menu-categories',
  'menu-items',
  'testimonials',
]);

export const ACTION_TYPES = Object.freeze([
  'none',
  'navigate',
  'external',
  'product',
  'service',
  'booking',
  'reservation',
  'cart',
  'checkout',
  'phone',
  'email',
]);

export const THEME_DEFAULTS = Object.freeze({
  colors: {
    primary: '#0B6B4F',
    secondary: '#111827',
    accent: '#D6A85F',
    background: '#FFFFFF',
    surface: '#F9FAFB',
    text: '#111827',
    muted: '#6B7280',
    border: '#E5E7EB',
  },

  typography: {
    headingFont: 'Inter',
    bodyFont: 'Inter',
    headingWeight: 600,
    bodyWeight: 400,
  },

  tokens: {
    radius: 'medium',
    spacing: 'comfortable',
    contentWidth: 'standard',
    buttonStyle: 'rounded',
  },
});

export const STOREFRONT_DEFAULTS = Object.freeze({
  version: STOREFRONT_VERSION,

  identity: {
    displayName: '',
    tagline: '',
    description: '',
    logo: '',
    favicon: '',
    announcement: '',
  },

  contact: {
    email: '',
    phone: '',
    whatsapp: '',
    address: '',
    city: '',
    country: '',
  },

  theme: THEME_DEFAULTS,

  templateId: '',
  templateVersion: 1,

  layout: {
    header: {
      variant: 'standard',
      settings: {},
    },
    footer: {
      variant: 'standard',
      settings: {},
    },
  },

  navigation: {
    primary: [],
    footer: [],
  },

  pages: [],

  seo: {
    title: '',
    description: '',
    keywords: [],
    ogImage: '',
    noIndex: false,
  },

  socialLinks: [],

  domain: {
    type: 'zuno',
    hostname: '',
    status: 'not_connected',
    verified: false,
  },

  publishing: {
    status: 'draft',
    publishedAt: null,
  },
});

export const LIMITS = Object.freeze({
  pages: 30,
  sectionsPerPage: 50,
  blocksPerSection: 100,
  navigationItems: 30,
  settingsKeys: 100,
  textLength: 10000,
  imageUrlLength: 3000,
  nestingDepth: 5,
});

const isObject = (value) =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value);

const cleanText = (value, max = LIMITS.textLength) =>
  typeof value === 'string'
    ? value.trim().slice(0, max)
    : '';

const createId = (prefix = 'item') =>
  `${prefix}-${Math.random().toString(36).slice(2, 11)}`;

const cleanId = (value, prefix = 'item') => {
  const id = cleanText(value, 120);

  return /^[a-zA-Z0-9_-]+$/.test(id)
    ? id
    : createId(prefix);
};

const cleanImage = (value) => {
  const image = cleanText(value, LIMITS.imageUrlLength);

  if (!image) return '';

  if (image.startsWith('/')) return image;

  try {
    const url = new URL(image);

    return ['http:', 'https:'].includes(url.protocol)
      ? url.href
      : '';
  } catch {
    return '';
  }
};

const cleanUrl = (value) => {
  const input = cleanText(value, 2000);

  if (!input) return '';

  try {
    const url = new URL(
      /^https?:\/\//i.test(input)
        ? input
        : `https://${input}`
    );

    return ['http:', 'https:'].includes(url.protocol)
      ? url.href
      : '';
  } catch {
    return '';
  }
};

const cleanValue = (value, depth = 0) => {
  if (depth > LIMITS.nestingDepth) return undefined;

  if (typeof value === 'string') {
    return cleanText(value);
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }

  if (typeof value === 'boolean' || value === null) {
    return value;
  }

  if (Array.isArray(value)) {
    return value
      .slice(0, 100)
      .map((item) => cleanValue(item, depth + 1))
      .filter((item) => item !== undefined);
  }

  if (isObject(value)) {
    const result = {};

    for (const [key, item] of Object.entries(value).slice(
      0,
      LIMITS.settingsKeys
    )) {
      if (!/^[a-zA-Z0-9_-]{1,100}$/.test(key)) continue;

      const cleaned = cleanValue(item, depth + 1);

      if (cleaned !== undefined) {
        result[key] = cleaned;
      }
    }

    return result;
  }

  return undefined;
};

export function normalizeBusinessType(type = 'product') {
  const value = cleanText(type, 50).toLowerCase();

  if (['hybrid', 'both', 'product_service'].includes(value)) {
    return 'hybrid';
  }

  if (['service', 'services', 'freelancer'].includes(value)) {
    return 'service';
  }

  if (value === 'restaurant') return 'restaurant';

  return 'product';
}

export function getBusinessCapabilities(type = 'product') {
  return {
    ...BUSINESS_CAPABILITIES[normalizeBusinessType(type)],
  };
}

export function normalizeTheme(input = {}) {
  const source = isObject(input) ? input : {};
  const colors = isObject(source.colors) ? source.colors : {};
  const typography = isObject(source.typography)
    ? source.typography
    : {};
  const tokens = isObject(source.tokens) ? source.tokens : {};

  const normalizeColor = (value, fallback) => {
    if (typeof value !== 'string') return fallback;

    let color = value.trim();

    if (!color.startsWith('#')) color = `#${color}`;

    if (/^#[0-9a-fA-F]{3}$/.test(color)) {
      color = `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`;
    }

    return /^#[0-9a-fA-F]{6}$/.test(color)
      ? color.toUpperCase()
      : fallback;
  };

  const allowed = {
    radius: ['none', 'small', 'medium', 'large', 'full'],
    spacing: ['compact', 'comfortable', 'spacious'],
    contentWidth: ['narrow', 'standard', 'wide', 'full'],
    buttonStyle: ['square', 'rounded', 'pill'],
  };

  return {
    colors: Object.fromEntries(
      Object.entries(THEME_DEFAULTS.colors).map(([key, fallback]) => [
        key,
        normalizeColor(colors[key], fallback),
      ])
    ),

    typography: {
      headingFont: cleanText(typography.headingFont, 100) || 'Inter',
      bodyFont: cleanText(typography.bodyFont, 100) || 'Inter',
      headingWeight: [400, 500, 600, 700, 800].includes(Number(typography.headingWeight))
        ? Number(typography.headingWeight)
        : 600,
      bodyWeight: [300, 400, 500, 600].includes(Number(typography.bodyWeight))
        ? Number(typography.bodyWeight)
        : 400,
    },

    tokens: Object.fromEntries(
      Object.entries(allowed).map(([key, values]) => [
        key,
        values.includes(tokens[key])
          ? tokens[key]
          : THEME_DEFAULTS.tokens[key],
      ])
    ),
  };
}

export function normalizeBlock(input = {}) {
  const source = isObject(input) ? input : {};

  const type = BLOCK_TYPES.includes(source.type)
    ? source.type
    : 'text';

  return {
    id: cleanId(source.id, 'block'),
    type,
    enabled: source.enabled !== false,
    settings: isObject(source.settings)
      ? cleanValue(source.settings) || {}
      : {},
  };
}

export function normalizeDataSource(input = {}) {
  if (!isObject(input)) return null;

  const type = DATA_SOURCE_TYPES.includes(input.type)
    ? input.type
    : null;

  if (!type) return null;

  const modes = [
    'all',
    'featured',
    'published',
    'newest',
    'category',
    'manual',
  ];
  const mode = modes.includes(input.mode) ? input.mode : 'all';
  const defaultSort = {
    products: mode === 'manual' ? 'default' : 'newest',
    'product-categories': 'name-asc',
    services: 'name-asc',
    projects: 'featured',
    'menu-categories': 'sort-order',
    'menu-items': 'sort-order',
    testimonials: 'default',
  }[type] || 'default';
  const configuredSort = cleanText(input.sort, 50);
  const sort = !configuredSort ||
    (configuredSort === 'newest' && (type !== 'products' || mode === 'manual'))
    ? defaultSort
    : configuredSort;

  return {
    type,
    mode,
    limit: Math.max(1, Math.min(100, Number(input.limit) || 8)),
    sort,
    categoryId: cleanText(input.categoryId, 120),
    itemIds: Array.isArray(input.itemIds)
      ? input.itemIds.slice(0, 100).map((id) => cleanText(id, 120)).filter(Boolean)
      : [],
  };
}

export function normalizeSection(input = {}) {
  const source = isObject(input) ? input : {};

  const type = SECTION_TYPES.includes(source.type)
    ? source.type
    : 'rich-text';

  return {
    id: cleanId(source.id, 'section'),
    type,
    enabled: source.enabled !== false,
    settings: isObject(source.settings)
      ? cleanValue(source.settings) || {}
      : {},
    dataSource: normalizeDataSource(source.dataSource),
    blocks: Array.isArray(source.blocks)
      ? source.blocks
          .slice(0, LIMITS.blocksPerSection)
          .filter(isObject)
          .map(normalizeBlock)
      : [],
  };
}

export function normalizePage(input = {}) {
  const source = isObject(input) ? input : {};

  const types = [
    'home',
    'about',
    'contact',
    'collection',
    'product',
    'service',
    'menu',
    'portfolio',
    'booking',
    'cart',
    'checkout',
    'custom',
  ];

  return {
    id: cleanId(source.id, 'page'),
    name: cleanText(source.name, 120) || 'Untitled page',
    slug: cleanText(source.slug, 120) || '/new-page',
    type: types.includes(source.type) ? source.type : 'custom',
    enabled: source.enabled !== false,

    settings: isObject(source.settings)
      ? cleanValue(source.settings) || {}
      : {},

    sections: Array.isArray(source.sections)
      ? source.sections
          .slice(0, LIMITS.sectionsPerPage)
          .filter(isObject)
          .map(normalizeSection)
      : [],
  };
}

export function normalizeNavigationItem(input = {}) {
  const source = isObject(input) ? input : {};

  const allowedTypes = [
    'page',
    'external',
    'products',
    'services',
    'menu',
    'portfolio',
    'booking',
    'cart',
    'contact',
  ];

  return {
    id: cleanId(source.id, 'nav'),
    label: cleanText(source.label, 80) || 'Untitled',
    type: allowedTypes.includes(source.type) ? source.type : 'page',
    target: cleanText(source.target, 500),
    enabled: source.enabled !== false,
    children: Array.isArray(source.children)
      ? source.children
          .slice(0, 20)
          .filter(isObject)
          .map((item) => ({
            id: cleanId(item.id, 'nav'),
            label: cleanText(item.label, 80),
            type: allowedTypes.includes(item.type) ? item.type : 'page',
            target: cleanText(item.target, 500),
            enabled: item.enabled !== false,
          }))
      : [],
  };
}

export function normalizeStorefront(input = {}) {
  const source = isObject(input) ? input : {};
  const identity = isObject(source.identity) ? source.identity : {};
  const contact = isObject(source.contact) ? source.contact : {};
  const layout = isObject(source.layout) ? source.layout : {};
  const navigation = isObject(source.navigation)
    ? source.navigation
    : {};
  const seo = isObject(source.seo) ? source.seo : {};
  const domain = isObject(source.domain) ? source.domain : {};
  const publishing = isObject(source.publishing)
    ? source.publishing
    : {};

  const pages = Array.isArray(source.pages)
    ? source.pages
        .slice(0, LIMITS.pages)
        .filter(isObject)
        .map(normalizePage)
    : [];

  const uniqueSlugs = new Set();

  for (const page of pages) {
    let slug = page.slug.replace(/^\/+|\/+$/g, '') || 'home';
    const base = slug;
    let suffix = 2;

    while (uniqueSlugs.has(slug)) {
      slug = `${base}-${suffix++}`;
    }

    uniqueSlugs.add(slug);
    page.slug = slug === 'home' && page.type === 'home' ? '/' : `/${slug}`;
  }

  const normalizeNavigation = (items) =>
    Array.isArray(items)
      ? items
          .slice(0, LIMITS.navigationItems)
          .filter(isObject)
          .map(normalizeNavigationItem)
      : [];

  const socialPlatforms = [
    'instagram',
    'facebook',
    'tiktok',
    'youtube',
    'x',
    'linkedin',
    'pinterest',
    'threads',
  ];

  const socialLinks = Array.isArray(source.socialLinks)
    ? source.socialLinks.slice(0, 12).filter(isObject).map((item) => ({
        id: cleanId(item.id, 'social'),
        platform: socialPlatforms.includes(item.platform)
          ? item.platform
          : 'instagram',
        url: cleanUrl(item.url),
        enabled: item.enabled !== false,
      })).filter((item) => item.url)
    : [];

  return {
    version: STOREFRONT_VERSION,

    identity: {
      displayName: cleanText(identity.displayName, 120),
      tagline: cleanText(identity.tagline, 180),
      description: cleanText(identity.description, 2000),
      logo: cleanImage(identity.logo),
      favicon: cleanImage(identity.favicon),
      announcement: cleanText(identity.announcement, 300),
    },

    contact: {
      email: cleanText(contact.email, 180),
      phone: cleanText(contact.phone, 50),
      whatsapp: cleanText(contact.whatsapp, 50),
      address: cleanText(contact.address, 300),
      city: cleanText(contact.city, 100),
      country: cleanText(contact.country, 100),
    },

    templateId: cleanText(source.templateId, 120),
    templateVersion: Math.max(1, Number(source.templateVersion) || 1),

    theme: normalizeTheme(source.theme),

    layout: {
      header: {
        variant: cleanText(layout.header?.variant, 80) || 'standard',
        settings: cleanValue(layout.header?.settings) || {},
      },
      footer: {
        variant: cleanText(layout.footer?.variant, 80) || 'standard',
        settings: cleanValue(layout.footer?.settings) || {},
      },
    },

    navigation: {
      primary: normalizeNavigation(navigation.primary),
      footer: normalizeNavigation(navigation.footer),
    },

    pages,

    seo: {
      title: cleanText(seo.title, 70),
      description: cleanText(seo.description, 180),
      keywords: Array.isArray(seo.keywords)
        ? seo.keywords.slice(0, 20).map((item) => cleanText(item, 50)).filter(Boolean)
        : [],
      ogImage: cleanImage(seo.ogImage),
      noIndex: Boolean(seo.noIndex),
    },

    socialLinks,

    domain: {
      type: domain.type === 'custom' ? 'custom' : 'zuno',
      hostname: cleanText(domain.hostname, 253).toLowerCase(),
      status: [
        'not_connected',
        'pending',
        'connected',
        'failed',
      ].includes(domain.status) ? domain.status : 'not_connected',
      verified: Boolean(domain.verified),
    },

    publishing: {
      status: ['draft', 'published', 'unpublished'].includes(publishing.status)
        ? publishing.status
        : 'draft',
      publishedAt: publishing.publishedAt || null,
    },
  };
}

export function createDefaultStorefront({
  businessName = '',
  templateId = '',
} = {}) {
  return normalizeStorefront({
    identity: {
      displayName: businessName,
    },
    templateId,
    pages: [
      {
        id: 'home',
        name: 'Home',
        slug: '/',
        type: 'home',
        sections: [
          {
            id: 'hero-main',
            type: 'hero',
            settings: {
              heading: businessName || 'Welcome to our business',
              description: 'Discover what we have to offer.',
              alignment: 'left',
            },
            blocks: [
              {
                id: 'hero-button',
                type: 'button',
                settings: {
                  label: 'Get started',
                  action: 'navigate',
                  target: '/contact',
                },
              },
            ],
          },
        ],
      },
    ],
  });
}
