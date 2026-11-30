
import {
  BUSINESS_TYPES,
  THEME_DEFAULTS,
  normalizeBusinessType,
  normalizeStorefront,
} from '../contract.js';

const defineTemplate = (template) =>
  Object.freeze({
    version: 1,
    ...template,
  });

const templates = [
  defineTemplate({
    id: 'commerce-editorial',
    name: 'Commerce Editorial',
    category: 'Ecommerce',
    description:
      'A polished product storefront with editorial imagery, curated collections and clear shopping paths.',
    businessTypes: ['product', 'hybrid'],
    tags: ['ecommerce', 'fashion', 'retail', 'products'],
    theme: {
      colors: {
        primary: '#242424',
        secondary: '#77716B',
        accent: '#C8A77B',
        background: '#FAF9F6',
        surface: '#F0EEE9',
        text: '#242424',
        muted: '#77716B',
        border: '#E6E1D9',
      },
      typography: {
        headingFont: 'Playfair Display',
        bodyFont: 'Inter',
        headingWeight: 600,
        bodyWeight: 400,
      },
      tokens: {
        radius: 'small',
        spacing: 'comfortable',
        contentWidth: 'wide',
        buttonStyle: 'square',
      },
    },
    layout: {
      header: { variant: 'minimal', settings: {} },
      footer: { variant: 'editorial', settings: {} },
    },
    navigation: [
      { label: 'Home', type: 'page', target: '/' },
      { label: 'Shop', type: 'products', target: '/products' },
      { label: 'Contact', type: 'contact', target: '/contact' },
      { label: 'Cart', type: 'cart', target: '/cart' },
    ],
    pages: [
      {
        id: 'home',
        name: 'Home',
        slug: '/',
        type: 'home',
        sections: [
          {
            id: 'hero',
            type: 'hero',
            settings: {
              eyebrow: 'THE NEW COLLECTION',
              heading: 'Everyday pieces. Thoughtfully chosen.',
              description:
                'Discover products selected for quality, function and style.',
              alignment: 'left',
              imagePosition: 'right',
              primaryAction: { label: 'Shop now', type: 'navigate', target: '/products' },
            },
          },
          {
            id: 'featured-products',
            type: 'featured-products',
            settings: { heading: 'Featured products', columns: 4 },
            dataSource: { type: 'products', mode: 'featured', limit: 8 },
          },
          {
            id: 'benefits',
            type: 'benefits',
            settings: {
              heading: 'A better way to shop',
              items: [
                { title: 'Quality first', description: 'Products chosen with care.' },
                { title: 'Easy ordering', description: 'A simple way to shop.' },
                { title: 'Personal service', description: 'Support when you need it.' },
              ],
            },
          },
          {
            id: 'collection',
            type: 'product-collection',
            settings: { heading: 'Explore the collection', columns: 3 },
            dataSource: { type: 'product-categories', mode: 'all', limit: 6 },
          },
          {
            id: 'contact',
            type: 'call-to-action',
            settings: {
              heading: 'Need a hand?',
              description: 'Get in touch with our team.',
              buttonLabel: 'Contact us',
              buttonTarget: '/contact',
            },
          },
        ],
      },
    ],
  }),

  defineTemplate({
    id: 'service-studio',
    name: 'Service Studio',
    category: 'Services',
    description:
      'A professional service website built around expertise, service discovery and appointment bookings.',
    businessTypes: ['service', 'hybrid'],
    tags: ['services', 'consulting', 'appointments', 'professional'],
    theme: {
      colors: {
        primary: '#315C4C',
        secondary: '#23342D',
        accent: '#C4A77D',
        background: '#FAFAF7',
        surface: '#F0F2ED',
        text: '#23342D',
        muted: '#748078',
        border: '#DFE5DF',
      },
      typography: {
        headingFont: 'DM Sans',
        bodyFont: 'Inter',
        headingWeight: 700,
        bodyWeight: 400,
      },
      tokens: {
        radius: 'medium',
        spacing: 'spacious',
        contentWidth: 'wide',
        buttonStyle: 'rounded',
      },
    },
    layout: {
      header: { variant: 'standard', settings: {} },
      footer: { variant: 'standard', settings: {} },
    },
    navigation: [
      { label: 'Home', type: 'page', target: '/' },
      { label: 'Services', type: 'services', target: '/services' },
      { label: 'Portfolio', type: 'portfolio', target: '/portfolio' },
      { label: 'Book now', type: 'booking', target: '/booking' },
      { label: 'Contact', type: 'contact', target: '/contact' },
    ],
    pages: [
      {
        id: 'home',
        name: 'Home',
        slug: '/',
        type: 'home',
        sections: [
          {
            id: 'hero',
            type: 'hero',
            settings: {
              eyebrow: 'PROFESSIONAL SERVICES',
              heading: 'Expert help. Real results.',
              description:
                'Discover practical services delivered with care and expertise.',
              alignment: 'left',
              primaryAction: { label: 'Explore services', type: 'navigate', target: '/services' },
              secondaryAction: { label: 'Book a session', type: 'booking', target: '/booking' },
            },
          },
          {
            id: 'services',
            type: 'featured-services',
            settings: { heading: 'How we can help', columns: 3 },
            dataSource: { type: 'services', mode: 'featured', limit: 6 },
          },
          {
            id: 'about',
            type: 'image-text',
            settings: {
              heading: 'Built around your needs',
              description:
                'Introduce your experience, approach and what makes your service different.',
              image: '',
              imagePosition: 'right',
            },
          },
          {
            id: 'portfolio',
            type: 'portfolio-grid',
            settings: { heading: 'Selected work', columns: 3 },
            dataSource: { type: 'projects', mode: 'published', limit: 6 },
          },
          {
            id: 'booking',
            type: 'booking-cta',
            settings: {
              heading: 'Ready to get started?',
              description: 'Choose a service and arrange your appointment.',
              buttonLabel: 'Book an appointment',
            },
          },
        ],
      },
    ],
  }),

  defineTemplate({
    id: 'restaurant-table',
    name: 'Restaurant & Dining',
    category: 'Restaurants',
    description:
      'A food-focused website for showcasing menus, encouraging orders and accepting table reservations.',
    businessTypes: ['restaurant', 'hybrid'],
    tags: ['restaurant', 'food', 'menu', 'dining', 'reservations'],
    theme: {
      colors: {
        primary: '#8A3D2B',
        secondary: '#2C211C',
        accent: '#D7A45B',
        background: '#FBF7F0',
        surface: '#F2EADF',
        text: '#2C211C',
        muted: '#82746A',
        border: '#E5D9C9',
      },
      typography: {
        headingFont: 'DM Serif Display',
        bodyFont: 'Inter',
        headingWeight: 600,
        bodyWeight: 400,
      },
      tokens: {
        radius: 'medium',
        spacing: 'comfortable',
        contentWidth: 'wide',
        buttonStyle: 'rounded',
      },
    },
    layout: {
      header: { variant: 'restaurant', settings: {} },
      footer: { variant: 'restaurant', settings: {} },
    },
    navigation: [
      { label: 'Home', type: 'page', target: '/' },
      { label: 'Our menu', type: 'menu', target: '/menu' },
      { label: 'Reservations', type: 'page', target: '/reservations' },
      { label: 'Contact', type: 'contact', target: '/contact' },
    ],
    pages: [
      {
        id: 'home',
        name: 'Home',
        slug: '/',
        type: 'home',
        sections: [
          {
            id: 'hero',
            type: 'hero',
            settings: {
              eyebrow: 'GOOD FOOD. GOOD MOMENTS.',
              heading: 'A table worth gathering around.',
              description:
                'Explore our menu, discover your favourites and plan your next visit.',
              alignment: 'center',
              primaryAction: { label: 'Explore menu', type: 'navigate', target: '/menu' },
              secondaryAction: { label: 'Book a table', type: 'reservation', target: '/reservations' },
            },
          },
          {
            id: 'featured-menu',
            type: 'featured-menu',
            settings: { heading: 'Customer favourites', columns: 3 },
            dataSource: { type: 'menu-items', mode: 'featured', limit: 6 },
          },
          {
            id: 'menu-categories',
            type: 'menu-categories',
            settings: { heading: 'Explore our menu' },
            dataSource: { type: 'menu-categories', mode: 'all', limit: 10 },
          },
          {
            id: 'about',
            type: 'image-text',
            settings: {
              heading: 'Made for good moments',
              description:
                'Tell guests about your food, atmosphere and what makes your restaurant special.',
              image: '',
              imagePosition: 'left',
            },
          },
          {
            id: 'reservation',
            type: 'reservation-cta',
            settings: {
              heading: 'Planning a visit?',
              description: 'Reserve a table for your next meal with us.',
              buttonLabel: 'Reserve a table',
            },
          },
        ],
      },
    ],
  }),

  defineTemplate({
    id: 'hybrid-business',
    name: 'All-in-One Business',
    category: 'General Business',
    description:
      'A flexible storefront for businesses offering products and services together.',
    businessTypes: ['hybrid'],
    tags: ['hybrid', 'products', 'services', 'business'],
    theme: {
      colors: {
        primary: '#0B6B4F',
        secondary: '#17251F',
        accent: '#D6A85F',
        background: '#FFFFFF',
        surface: '#F4F7F4',
        text: '#17251F',
        muted: '#6B756F',
        border: '#E2E8E3',
      },
      typography: {
        headingFont: 'Inter',
        bodyFont: 'Inter',
        headingWeight: 700,
        bodyWeight: 400,
      },
      tokens: {
        radius: 'medium',
        spacing: 'comfortable',
        contentWidth: 'wide',
        buttonStyle: 'rounded',
      },
    },
    layout: {
      header: { variant: 'standard', settings: {} },
      footer: { variant: 'standard', settings: {} },
    },
    navigation: [
      { label: 'Home', type: 'page', target: '/' },
      { label: 'Products', type: 'products', target: '/products' },
      { label: 'Services', type: 'services', target: '/services' },
      { label: 'Contact', type: 'contact', target: '/contact' },
    ],
    pages: [
      {
        id: 'home',
        name: 'Home',
        slug: '/',
        type: 'home',
        sections: [
          {
            id: 'hero',
            type: 'hero',
            settings: {
              eyebrow: 'WELCOME',
              heading: 'Everything you need, in one place.',
              description:
                'Discover our products and services, and find the right solution for you.',
              alignment: 'left',
              primaryAction: { label: 'Explore products', type: 'navigate', target: '/products' },
              secondaryAction: { label: 'View services', type: 'navigate', target: '/services' },
            },
          },
          {
            id: 'products',
            type: 'featured-products',
            settings: { heading: 'Popular products', columns: 4 },
            dataSource: { type: 'products', mode: 'featured', limit: 8 },
          },
          {
            id: 'services',
            type: 'featured-services',
            settings: { heading: 'Our services', columns: 3 },
            dataSource: { type: 'services', mode: 'featured', limit: 6 },
          },
          {
            id: 'about',
            type: 'rich-text',
            settings: {
              heading: 'One business. More ways to help.',
              content:
                'Introduce your business, explain your approach and help customers understand everything you offer.',
            },
          },
          {
            id: 'contact',
            type: 'call-to-action',
            settings: {
              heading: 'How can we help?',
              description: 'Talk to our team about products, services or anything else.',
              buttonLabel: 'Get in touch',
              buttonTarget: '/contact',
            },
          },
        ],
      },
    ],
  }),
];

export function getStorefrontTemplates({ businessType } = {}) {
  const type = businessType
    ? normalizeBusinessType(businessType)
    : null;

  return templates
    .filter((item) => !type || item.businessTypes.includes(type))
    .map((item) => ({
      ...item,
      theme: structuredClone(item.theme),
      layout: structuredClone(item.layout),
      navigation: structuredClone(item.navigation),
      pages: structuredClone(item.pages),
      tags: [...item.tags],
      businessTypes: [...item.businessTypes],
    }));
}

export function getStorefrontTemplate(templateId) {
  const selected = templates.find((item) => item.id === templateId);

  if (!selected) return null;

  return getStorefrontTemplates().find((item) => item.id === selected.id);
}


function createSystemPages(businessType) {
  const pages = [];

  if (['product', 'hybrid'].includes(businessType)) {
    pages.push({
      id: 'products',
      name: 'Products',
      slug: '/products',
      type: 'collection',
      sections: [
        {
          id: 'products-heading',
          type: 'hero',
          settings: {
            heading: 'Explore our products',
            description: 'Discover everything available in our store.',
            alignment: 'left',
          },
        },
        {
          id: 'products-list',
          type: 'featured-products',
          settings: { heading: 'All products', columns: 4 },
          dataSource: { type: 'products', mode: 'published', limit: 100 },
        },
      ],
    });
  }

  if (['service', 'hybrid'].includes(businessType)) {
    pages.push(
      {
        id: 'services',
        name: 'Services',
        slug: '/services',
        type: 'service',
        sections: [
          {
            id: 'services-heading',
            type: 'hero',
            settings: {
              heading: 'Our services',
              description: 'Explore how we can help you.',
            },
          },
          {
            id: 'services-list',
            type: 'service-list',
            settings: { heading: 'Available services' },
            dataSource: { type: 'services', mode: 'published', limit: 100 },
          },
        ],
      },
      {
        id: 'portfolio',
        name: 'Portfolio',
        slug: '/portfolio',
        type: 'portfolio',
        sections: [
          {
            id: 'portfolio-heading',
            type: 'hero',
            settings: { heading: 'Our work', description: 'Explore selected projects.' },
          },
          {
            id: 'portfolio-projects',
            type: 'portfolio-grid',
            settings: { heading: 'Selected projects', columns: 3 },
            dataSource: { type: 'projects', mode: 'published', limit: 100 },
          },
        ],
      },
      {
        id: 'booking',
        name: 'Booking',
        slug: '/booking',
        type: 'booking',
        sections: [
          {
            id: 'booking-content',
            type: 'booking-cta',
            settings: {
              heading: 'Book an appointment',
              description: 'Choose a service and arrange a time.',
              buttonLabel: 'Explore services',
            },
          },
        ],
      }
    );
  }

  if (['restaurant', 'hybrid'].includes(businessType)) {
    pages.push(
      {
        id: 'menu',
        name: 'Menu',
        slug: '/menu',
        type: 'menu',
        sections: [
          {
            id: 'menu-heading',
            type: 'hero',
            settings: {
              heading: 'Our menu',
              description: 'Explore our food and drinks.',
            },
          },
          {
            id: 'menu-categories',
            type: 'menu-categories',
            settings: { heading: 'Browse categories' },
            dataSource: { type: 'menu-categories', mode: 'all', limit: 100 },
          },
          {
            id: 'menu-items',
            type: 'featured-menu',
            settings: { heading: 'Our menu', columns: 3 },
            dataSource: { type: 'menu-items', mode: 'published', limit: 100 },
          },
        ],
      },
      {
        id: 'reservations',
        name: 'Reservations',
        slug: '/reservations',
        type: 'custom',
        sections: [
          {
            id: 'reservation-content',
            type: 'reservation-cta',
            settings: {
              heading: 'Reserve a table',
              description: 'Plan your next visit with us.',
              buttonLabel: 'Request a reservation',
            },
          },
        ],
      }
    );
  }

  pages.push({
    id: 'contact',
    name: 'Contact',
    slug: '/contact',
    type: 'contact',
    sections: [
      {
        id: 'contact-content',
        type: 'contact-details',
        settings: { heading: 'Get in touch' },
      },
    ],
  });

  return pages;
}


export function createStorefrontFromTemplate({
  businessName = '',
  businessType = 'product',
  templateId,
} = {}) {
  const type = normalizeBusinessType(businessType);
  const selected = getStorefrontTemplate(templateId);

  if (!selected) {
    throw new Error('The selected storefront template does not exist.');
  }

  if (!BUSINESS_TYPES.includes(type) || !selected.businessTypes.includes(type)) {
    throw new Error('This template is not available for this business type.');
  }

const pages = [
  ...selected.pages,
  ...createSystemPages(type),
];

  return normalizeStorefront({
    version: 5,
    identity: { displayName: businessName },
    templateId: selected.id,
    templateVersion: selected.version,
    theme: {
      ...THEME_DEFAULTS,
      ...selected.theme,
    },
    layout: selected.layout,
    navigation: { primary: selected.navigation, footer: [] },
    pages,
    publishing: { status: 'draft', publishedAt: null },
  });
}

export default templates;
