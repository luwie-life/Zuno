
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

const createTemplate = ({
  id,
  name,
  category,
  description,
  businessTypes,
  tags,
  colors,
  headingFont,
  bodyFont = 'Inter',
  headingWeight = 600,
  radius = 'medium',
  spacing = 'comfortable',
  contentWidth = 'wide',
  buttonStyle = 'rounded',
  header = 'standard',
  footer = 'standard',
  navigation,
  sections,
}) =>
  defineTemplate({
    id,
    name,
    category,
    description,
    businessTypes,
    tags,
    theme: {
      colors,
      typography: {
        headingFont,
        bodyFont,
        headingWeight,
        bodyWeight: 400,
      },
      tokens: { radius, spacing, contentWidth, buttonStyle },
    },
    layout: {
      header: { variant: header, settings: {} },
      footer: { variant: footer, settings: {} },
    },
    navigation,
    pages: [
      {
        id: 'home',
        name: 'Home',
        slug: '/',
        type: 'home',
        sections,
      },
    ],
  });

const templates = [
  defineTemplate({
    id: 'commerce-editorial',
    name: 'Commerce Editorial',
    category: 'Ecommerce',
    description:
      'A polished product storefront with editorial imagery, curated collections and clear shopping paths.',
    businessTypes: ['product'],
    legacyBusinessTypes: ['hybrid'],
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
              heading: 'Everyday products. Ready to explore.',
              description:
                'Browse the products available from this business.',
              alignment: 'left',
              imagePosition: 'right',
              primaryAction: { label: 'Shop now', type: 'navigate', target: '/products' },
            },
          },
          {
            id: 'featured-products',
            type: 'featured-products',
            settings: { heading: 'Shop the latest', columns: 4 },
            dataSource: { type: 'products', mode: 'newest', limit: 8 },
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
    businessTypes: ['service'],
    legacyBusinessTypes: ['hybrid'],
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
              heading: 'Find the right support for your needs.',
              description:
                'Browse services and choose an appointment that works for you.',
              alignment: 'left',
              primaryAction: { label: 'Explore services', type: 'navigate', target: '/services' },
              secondaryAction: { label: 'Book a session', type: 'booking', target: '/booking' },
            },
          },
          {
            id: 'services',
            type: 'featured-services',
            settings: { heading: 'How we can help', columns: 3 },
            dataSource: { type: 'services', mode: 'published', limit: 6 },
          },
          {
            id: 'about',
            type: 'image-text',
            settings: {
              heading: 'Built around your needs',
              description: '',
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
    businessTypes: ['restaurant'],
    legacyBusinessTypes: ['hybrid'],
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
            settings: { heading: 'On the menu', columns: 3 },
            dataSource: { type: 'menu-items', mode: 'published', limit: 6 },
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
              description: '',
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
      { label: 'Portfolio', type: 'portfolio', target: '/portfolio' },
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
            settings: { heading: 'Explore products', columns: 4 },
            dataSource: { type: 'products', mode: 'newest', limit: 8 },
          },
          {
            id: 'product-collections',
            type: 'product-collection',
            settings: { heading: 'Shop by category', columns: 3 },
            dataSource: { type: 'product-categories', mode: 'all', limit: 6 },
          },
          {
            id: 'services',
            type: 'featured-services',
            settings: { heading: 'Our services', columns: 3 },
            dataSource: { type: 'services', mode: 'published', limit: 6 },
          },
          {
            id: 'portfolio',
            type: 'portfolio-grid',
            settings: { heading: 'Our work', columns: 3 },
            dataSource: { type: 'projects', mode: 'published', limit: 6 },
          },
          {
            id: 'about',
            type: 'rich-text',
            settings: {
              heading: 'About this business',
              content: '',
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

  createTemplate({
    id: 'product-market-grid',
    name: 'Market Grid',
    category: 'Ecommerce',
    description:
      'A direct-to-shopping layout with a bold offer, category shortcuts and a compact best-sellers grid.',
    businessTypes: ['product'],
    tags: ['shop', 'market', 'catalog', 'best sellers'],
    colors: {
      primary: '#2457A6', secondary: '#19345C', accent: '#F3B43F',
      background: '#F7F9FC', surface: '#EAF0F8', text: '#19345C',
      muted: '#64748B', border: '#D8E1ED',
    },
    headingFont: 'Inter',
    headingWeight: 700,
    radius: 'small',
    spacing: 'compact',
    buttonStyle: 'pill',
    navigation: [
      { label: 'Home', type: 'page', target: '/' },
      { label: 'Shop', type: 'products', target: '/products' },
      { label: 'Contact', type: 'contact', target: '/contact' },
      { label: 'Cart', type: 'cart', target: '/cart' },
    ],
    sections: [
      {
        id: 'hero',
        type: 'hero',
        settings: {
          eyebrow: 'GOOD FINDS, ALL IN ONE PLACE',
          heading: 'Find your next everyday favourite.',
          description: 'Shop useful, well-chosen products from our latest collections.',
          alignment: 'center',
          primaryAction: { label: 'Browse all products', type: 'navigate', target: '/products' },
        },
      },
      {
        id: 'categories',
        type: 'product-collection',
        settings: { heading: 'Shop by category', columns: 4 },
        dataSource: { type: 'product-categories', mode: 'all', limit: 8, sort: 'name-asc' },
      },
      {
        id: 'best-sellers',
        type: 'featured-products',
        settings: { heading: 'Popular right now', columns: 4 },
        dataSource: { type: 'products', mode: 'newest', limit: 8, sort: 'newest' },
      },
      {
        id: 'shipping-benefits',
        type: 'benefits',
        settings: {
          heading: 'A better way to shop',
          items: [
            { title: 'Thoughtfully selected', description: 'Products chosen for quality and usefulness.' },
            { title: 'Easy ordering', description: 'A simple path from discovery to checkout.' },
          ],
        },
      },
    ],
  }),

  createTemplate({
    id: 'product-launch-catalog',
    name: 'Launch Catalog',
    category: 'Ecommerce',
    description:
      'A campaign-led storefront that introduces a collection first, then moves shoppers into the full catalog.',
    businessTypes: ['product'],
    tags: ['launch', 'collection', 'campaign', 'catalog'],
    colors: {
      primary: '#6A3F75', secondary: '#33233A', accent: '#D9A7C7',
      background: '#FCF8FC', surface: '#F4EAF4', text: '#33233A',
      muted: '#776A7B', border: '#E8DCE9',
    },
    headingFont: 'DM Serif Display',
    headingWeight: 600,
    radius: 'large',
    spacing: 'spacious',
    contentWidth: 'wide',
    header: 'minimal',
    footer: 'editorial',
    navigation: [
      { label: 'Home', type: 'page', target: '/' },
      { label: 'The collection', type: 'products', target: '/products' },
      { label: 'Contact', type: 'contact', target: '/contact' },
      { label: 'Cart', type: 'cart', target: '/cart' },
    ],
    sections: [
      {
        id: 'hero',
        type: 'hero',
        settings: {
          eyebrow: 'A NEW COLLECTION',
          heading: 'Made to be noticed. Chosen to be kept.',
          description: 'Meet our latest arrivals and the ideas behind them.',
          alignment: 'left',
          imagePosition: 'right',
          primaryAction: { label: 'Discover the collection', type: 'navigate', target: '/products' },
        },
      },
      {
        id: 'collection-story',
        type: 'image-text',
        settings: {
          heading: 'A little more considered',
          description: 'Every piece is selected with care, designed to work beautifully in your everyday life.',
          image: '',
          imagePosition: 'right',
        },
      },
      {
        id: 'new-arrivals',
        type: 'featured-products',
        settings: { heading: 'Just arrived', columns: 3 },
        dataSource: { type: 'products', mode: 'newest', limit: 6, sort: 'newest' },
      },
      {
        id: 'collection-cta',
        type: 'call-to-action',
        settings: {
          heading: 'Explore every find',
          description: 'Browse the full catalog and find the right fit for you.',
          buttonLabel: 'Shop all products',
          buttonTarget: '/products',
        },
      },
    ],
  }),

  createTemplate({
    id: 'product-maker-story',
    name: 'Maker Story',
    category: 'Ecommerce',
    description:
      'A maker-focused shop that leads with the craft, then connects the story to products and customer reviews.',
    businessTypes: ['product'],
    tags: ['maker', 'handmade', 'craft', 'story'],
    colors: {
      primary: '#55704D', secondary: '#29382C', accent: '#D69A55',
      background: '#FAF8F1', surface: '#EEEBDD', text: '#29382C',
      muted: '#74766A', border: '#DEDCCF',
    },
    headingFont: 'Lora',
    headingWeight: 600,
    radius: 'medium',
    spacing: 'spacious',
    buttonStyle: 'square',
    header: 'minimal',
    footer: 'editorial',
    navigation: [
      { label: 'Home', type: 'page', target: '/' },
      { label: 'Shop', type: 'products', target: '/products' },
      { label: 'Contact', type: 'contact', target: '/contact' },
      { label: 'Cart', type: 'cart', target: '/cart' },
    ],
    sections: [
      {
        id: 'hero',
        type: 'hero',
        settings: {
          eyebrow: 'MADE WITH INTENTION',
          heading: 'Useful things, made with care.',
          description: 'Discover small-batch products shaped by craft, materials and thoughtful details.',
          alignment: 'left',
          primaryAction: { label: 'Shop the range', type: 'navigate', target: '/products' },
        },
      },
      {
        id: 'maker-story',
        type: 'image-text',
        settings: {
          heading: 'The hands behind the work',
          description: 'We believe the best everyday objects are made with patience and purpose.',
          image: '',
          imagePosition: 'left',
        },
      },
      {
        id: 'small-batch',
        type: 'featured-products',
        settings: { heading: 'From our workbench', columns: 3 },
        dataSource: { type: 'products', mode: 'all', limit: 6, sort: 'newest' },
      },
      {
        id: 'maker-benefits',
        type: 'benefits',
        settings: {
          heading: 'Made to last',
          items: [
            { title: 'Considered materials', description: 'Selected for function, feel and longevity.' },
            { title: 'Small-batch craft', description: 'Careful attention in every stage of making.' },
          ],
        },
      },
      {
        id: 'maker-testimonials',
        type: 'testimonials',
        settings: { heading: 'Notes from our customers', items: [] },
      },
    ],
  }),

  createTemplate({
    id: 'service-consultant',
    name: 'Consultant Profile',
    category: 'Services',
    description:
      'A credibility-first profile for consultants, advisors and independent professionals.',
    businessTypes: ['service'],
    tags: ['consultant', 'advisor', 'professional', 'expertise'],
    colors: {
      primary: '#315D74', secondary: '#1F3440', accent: '#E0A96D',
      background: '#F8FAFB', surface: '#EAF1F4', text: '#1F3440',
      muted: '#657681', border: '#D9E3E8',
    },
    headingFont: 'DM Sans',
    headingWeight: 700,
    radius: 'small',
    spacing: 'comfortable',
    buttonStyle: 'square',
    navigation: [
      { label: 'Home', type: 'page', target: '/' },
      { label: 'Services', type: 'services', target: '/services' },
      { label: 'Portfolio', type: 'portfolio', target: '/portfolio' },
      { label: 'Book a call', type: 'booking', target: '/booking' },
      { label: 'Contact', type: 'contact', target: '/contact' },
    ],
    sections: [
      {
        id: 'hero',
        type: 'hero',
        settings: {
          eyebrow: 'PRACTICAL EXPERTISE',
          heading: 'Clear advice for your next big decision.',
          description: 'Work with an experienced partner to turn complex challenges into focused plans.',
          alignment: 'left',
          primaryAction: { label: 'Explore services', type: 'navigate', target: '/services' },
          secondaryAction: { label: 'Book an introduction', type: 'booking', target: '/booking' },
        },
      },
      {
        id: 'expertise',
        type: 'benefits',
        settings: {
          heading: 'How I can support you',
          items: [
            { title: 'Strategy', description: 'A clear plan grounded in your goals.' },
            { title: 'Implementation', description: 'Hands-on support from decision to delivery.' },
            { title: 'Perspective', description: 'An experienced partner for difficult choices.' },
          ],
        },
      },
      {
        id: 'services',
        type: 'featured-services',
        settings: { heading: 'Ways to work together', columns: 2 },
        dataSource: { type: 'services', mode: 'published', limit: 6, sort: 'name-asc' },
      },
      {
        id: 'approach',
        type: 'rich-text',
        settings: {
          heading: 'A thoughtful, collaborative approach',
          content: 'Every engagement begins with listening, shared goals and a practical next step.',
        },
      },
      {
        id: 'booking',
        type: 'booking-cta',
        settings: {
          heading: 'Start with a conversation',
          description: 'Book an introduction and tell me what you are working through.',
          buttonLabel: 'Book a consultation',
        },
      },
    ],
  }),

  createTemplate({
    id: 'service-booking-first',
    name: 'Appointment Studio',
    category: 'Services',
    description:
      'A booking-first service page that helps visitors understand sessions, choose a service and take the next step.',
    businessTypes: ['service'],
    tags: ['appointments', 'booking', 'wellness', 'studio'],
    colors: {
      primary: '#A14F63', secondary: '#482F37', accent: '#E5B9A1',
      background: '#FFF9F7', surface: '#F7EAE7', text: '#482F37',
      muted: '#806D72', border: '#EBD8D5',
    },
    headingFont: 'DM Serif Display',
    headingWeight: 600,
    radius: 'large',
    spacing: 'spacious',
    buttonStyle: 'pill',
    navigation: [
      { label: 'Home', type: 'page', target: '/' },
      { label: 'Sessions', type: 'services', target: '/services' },
      { label: 'Book now', type: 'booking', target: '/booking' },
      { label: 'Contact', type: 'contact', target: '/contact' },
    ],
    sections: [
      {
        id: 'hero',
        type: 'hero',
        settings: {
          eyebrow: 'MAKE SPACE FOR YOURSELF',
          heading: 'A little time, just for you.',
          description: 'Find a session that fits your needs and reserve a time that works.',
          alignment: 'center',
          primaryAction: { label: 'See available sessions', type: 'navigate', target: '/services' },
          secondaryAction: { label: 'Book an appointment', type: 'booking', target: '/booking' },
        },
      },
      {
        id: 'sessions',
        type: 'service-list',
        settings: { heading: 'Choose your session' },
        dataSource: { type: 'services', mode: 'published', limit: 8, sort: 'name-asc' },
      },
      {
        id: 'session-benefits',
        type: 'benefits',
        settings: {
          heading: 'What to expect',
          items: [
            { title: 'A personal welcome', description: 'We begin with your goals and preferences.' },
            { title: 'Time to focus', description: 'Your appointment is reserved for you.' },
          ],
        },
      },
      {
        id: 'testimonials',
        type: 'testimonials',
        settings: { heading: 'Kind words', items: [] },
      },
      {
        id: 'booking',
        type: 'booking-cta',
        settings: {
          heading: 'Ready to reserve your time?',
          description: 'Choose a session and request an appointment.',
          buttonLabel: 'Book now',
        },
      },
    ],
  }),

  createTemplate({
    id: 'service-creative-portfolio',
    name: 'Creative Portfolio',
    category: 'Services',
    description:
      'A visual portfolio for designers, photographers and creative studios, with project work leading into services.',
    businessTypes: ['service'],
    tags: ['creative', 'portfolio', 'design', 'photography'],
    colors: {
      primary: '#6B4E8A', secondary: '#2F2638', accent: '#E0C65A',
      background: '#FBFAFD', surface: '#F0ECF5', text: '#2F2638',
      muted: '#756D7E', border: '#E2DCEB',
    },
    headingFont: 'Playfair Display',
    headingWeight: 600,
    radius: 'none',
    spacing: 'spacious',
    contentWidth: 'full',
    buttonStyle: 'square',
    header: 'minimal',
    footer: 'editorial',
    navigation: [
      { label: 'Home', type: 'page', target: '/' },
      { label: 'Work', type: 'portfolio', target: '/portfolio' },
      { label: 'Services', type: 'services', target: '/services' },
      { label: 'Contact', type: 'contact', target: '/contact' },
    ],
    sections: [
      {
        id: 'hero',
        type: 'hero',
        settings: {
          eyebrow: 'INDEPENDENT CREATIVE STUDIO',
          heading: 'Ideas made tangible.',
          description: 'Selected projects, thoughtful collaboration and creative services for ambitious ideas.',
          alignment: 'left',
          primaryAction: { label: 'View selected work', type: 'navigate', target: '/portfolio' },
        },
      },
      {
        id: 'projects',
        type: 'portfolio-grid',
        settings: { heading: 'Selected projects', columns: 3 },
        dataSource: { type: 'projects', mode: 'featured', limit: 9, sort: 'featured' },
      },
      {
        id: 'services',
        type: 'featured-services',
        settings: { heading: 'Creative services', columns: 3 },
        dataSource: { type: 'services', mode: 'published', limit: 6, sort: 'name-asc' },
      },
      {
        id: 'studio-story',
        type: 'image-text',
        settings: {
          heading: 'Good work starts with a good conversation',
          description: 'Tell us about the idea you are ready to bring to life.',
          image: '',
          imagePosition: 'left',
        },
      },
      {
        id: 'contact',
        type: 'call-to-action',
        settings: {
          heading: 'Have a project in mind?',
          description: 'Let’s talk about what we can create together.',
          buttonLabel: 'Start a conversation',
          buttonTarget: '/contact',
        },
      },
    ],
  }),

  createTemplate({
    id: 'restaurant-cafe-menu',
    name: 'Neighbourhood Cafe',
    category: 'Restaurants',
    description:
      'A welcoming cafe layout that puts menu categories and convenient food ordering within easy reach.',
    businessTypes: ['restaurant'],
    tags: ['cafe', 'coffee', 'menu', 'casual dining'],
    colors: {
      primary: '#7A5637', secondary: '#33271E', accent: '#CFA56D',
      background: '#FBF7F0', surface: '#F0E7D9', text: '#33271E',
      muted: '#796E62', border: '#E2D6C5',
    },
    headingFont: 'Lora',
    headingWeight: 600,
    radius: 'medium',
    spacing: 'comfortable',
    buttonStyle: 'pill',
    header: 'restaurant',
    footer: 'restaurant',
    navigation: [
      { label: 'Home', type: 'page', target: '/' },
      { label: 'Menu', type: 'menu', target: '/menu' },
      { label: 'Reservations', type: 'page', target: '/reservations' },
      { label: 'Contact', type: 'contact', target: '/contact' },
    ],
    sections: [
      {
        id: 'hero',
        type: 'hero',
        settings: {
          eyebrow: 'YOUR LOCAL COFFEE & KITCHEN',
          heading: 'Come in, slow down, stay awhile.',
          description: 'Good coffee, fresh plates and a warm welcome from morning to afternoon.',
          alignment: 'center',
          primaryAction: { label: 'See the menu', type: 'navigate', target: '/menu' },
          secondaryAction: { label: 'Reserve a table', type: 'reservation', target: '/reservations' },
        },
      },
      {
        id: 'cafe-menu',
        type: 'featured-menu',
        settings: { heading: 'Cafe favourites', columns: 3 },
        dataSource: { type: 'menu-items', mode: 'published', limit: 6, sort: 'sort-order' },
      },
      {
        id: 'menu-groups',
        type: 'menu-categories',
        settings: { heading: 'Find something delicious' },
        dataSource: { type: 'menu-categories', mode: 'all', limit: 8, sort: 'sort-order' },
      },
      {
        id: 'cafe-story',
        type: 'image-text',
        settings: {
          heading: 'A neighbourhood kind of place',
          description: 'Drop by for your morning coffee, a relaxed lunch or a catch-up with friends.',
          image: '',
          imagePosition: 'right',
        },
      },
      {
        id: 'reservation',
        type: 'reservation-cta',
        settings: {
          heading: 'Save a seat',
          description: 'Planning a visit? Send us a reservation request.',
          buttonLabel: 'Request a table',
        },
      },
    ],
  }),

  createTemplate({
    id: 'restaurant-chef-table',
    name: 'Chef’s Table',
    category: 'Restaurants',
    description:
      'An intimate dining presentation with an editorial introduction, curated dishes and a focused reservation callout.',
    businessTypes: ['restaurant'],
    tags: ['fine dining', 'chef', 'seasonal', 'reservations'],
    colors: {
      primary: '#8E3B32', secondary: '#291F1D', accent: '#D6B06B',
      background: '#FAF6F0', surface: '#EFE6D9', text: '#291F1D',
      muted: '#7B7069', border: '#DDD1C1',
    },
    headingFont: 'DM Serif Display',
    headingWeight: 600,
    radius: 'small',
    spacing: 'spacious',
    buttonStyle: 'square',
    header: 'restaurant',
    footer: 'editorial',
    navigation: [
      { label: 'Home', type: 'page', target: '/' },
      { label: 'The menu', type: 'menu', target: '/menu' },
      { label: 'Reservations', type: 'page', target: '/reservations' },
      { label: 'Contact', type: 'contact', target: '/contact' },
    ],
    sections: [
      {
        id: 'hero',
        type: 'hero',
        settings: {
          eyebrow: 'SEASONAL COOKING · MADE TO BE SHARED',
          heading: 'A considered menu for memorable evenings.',
          description: 'Explore the ingredients, flavours and dishes shaping our current menu.',
          alignment: 'left',
          primaryAction: { label: 'Explore the menu', type: 'navigate', target: '/menu' },
          secondaryAction: { label: 'Plan your visit', type: 'reservation', target: '/reservations' },
        },
      },
      {
        id: 'chef-note',
        type: 'rich-text',
        settings: {
          heading: 'From our kitchen',
          content: 'We cook with the season, source with care and make room at the table for good company.',
        },
      },
      {
        id: 'signature-dishes',
        type: 'featured-menu',
        settings: { heading: 'A few house favourites', columns: 2 },
        dataSource: { type: 'menu-items', mode: 'published', limit: 4, sort: 'sort-order' },
      },
      {
        id: 'dining-benefits',
        type: 'benefits',
        settings: {
          heading: 'The details matter',
          items: [
            { title: 'Seasonal ingredients', description: 'A menu that follows what is fresh.' },
            { title: 'Thoughtful hospitality', description: 'A warm welcome from the first course.' },
          ],
        },
      },
      {
        id: 'reservation',
        type: 'reservation-cta',
        settings: {
          heading: 'Join us at the table',
          description: 'Make an evening of it. Send us your preferred date and party size.',
          buttonLabel: 'Request a reservation',
        },
      },
    ],
  }),

  createTemplate({
    id: 'restaurant-fast-casual',
    name: 'Fast Casual',
    category: 'Restaurants',
    description:
      'A quick-order layout for takeaway and counter-service restaurants, with menu categories and ordering actions up front.',
    businessTypes: ['restaurant'],
    tags: ['takeaway', 'quick service', 'ordering', 'menu'],
    colors: {
      primary: '#C7472D', secondary: '#34241E', accent: '#F0C13E',
      background: '#FFFCF5', surface: '#F7EEDB', text: '#34241E',
      muted: '#786C5D', border: '#E9DCC4',
    },
    headingFont: 'Inter',
    headingWeight: 800,
    radius: 'large',
    spacing: 'compact',
    buttonStyle: 'pill',
    header: 'restaurant',
    footer: 'restaurant',
    navigation: [
      { label: 'Home', type: 'page', target: '/' },
      { label: 'Order menu', type: 'menu', target: '/menu' },
      { label: 'Pickup info', type: 'page', target: '/contact' },
      { label: 'Contact', type: 'contact', target: '/contact' },
    ],
    sections: [
      {
        id: 'hero',
        type: 'hero',
        settings: {
          eyebrow: 'FRESH, FAST, AND READY WHEN YOU ARE',
          heading: 'Your next great meal is a few clicks away.',
          description: 'Explore the menu and choose your favourites for pickup or delivery.',
          alignment: 'left',
          primaryAction: { label: 'Start an order', type: 'navigate', target: '/menu' },
        },
      },
      {
        id: 'quick-picks',
        type: 'featured-menu',
        settings: { heading: 'Popular picks', columns: 4 },
        dataSource: { type: 'menu-items', mode: 'published', limit: 8, sort: 'sort-order' },
      },
      {
        id: 'quick-menu',
        type: 'menu-categories',
        settings: { heading: 'Order by category' },
        dataSource: { type: 'menu-categories', mode: 'all', limit: 10, sort: 'sort-order' },
      },
      {
        id: 'pickup-info',
        type: 'benefits',
        settings: {
          heading: 'Good food, no fuss',
          items: [
            { title: 'Made fresh', description: 'Prepared when you place your order.' },
            { title: 'Easy pickup', description: 'Find our location and collection details on the contact page.' },
          ],
        },
      },
    ],
  }),

  createTemplate({
    id: 'hybrid-shop-and-studio',
    name: 'Shop & Studio',
    category: 'General Business',
    description:
      'A product-led hybrid storefront with a service booking path for businesses that sell goods and expertise.',
    businessTypes: ['hybrid'],
    tags: ['hybrid', 'shop', 'studio', 'products', 'services'],
    colors: {
      primary: '#1C6C62', secondary: '#1D3432', accent: '#E2A567',
      background: '#F7FBF9', surface: '#E7F1EC', text: '#1D3432',
      muted: '#637772', border: '#D5E4DD',
    },
    headingFont: 'DM Sans',
    headingWeight: 700,
    radius: 'medium',
    spacing: 'comfortable',
    buttonStyle: 'rounded',
    navigation: [
      { label: 'Home', type: 'page', target: '/' },
      { label: 'Shop', type: 'products', target: '/products' },
      { label: 'Services', type: 'services', target: '/services' },
      { label: 'Book now', type: 'booking', target: '/booking' },
      { label: 'Contact', type: 'contact', target: '/contact' },
    ],
    sections: [
      {
        id: 'hero',
        type: 'hero',
        settings: {
          eyebrow: 'PRODUCTS WITH A PERSONAL TOUCH',
          heading: 'Find your essentials. Get help choosing.',
          description: 'Explore the collection or book time with our team for one-to-one support.',
          alignment: 'left',
          primaryAction: { label: 'Shop products', type: 'navigate', target: '/products' },
          secondaryAction: { label: 'Explore services', type: 'navigate', target: '/services' },
        },
      },
      {
        id: 'shop-favorites',
        type: 'featured-products',
        settings: { heading: 'Customer favourites', columns: 3 },
        dataSource: { type: 'products', mode: 'newest', limit: 6, sort: 'newest' },
      },
      {
        id: 'studio-services',
        type: 'featured-services',
        settings: { heading: 'Personal guidance', columns: 2 },
        dataSource: { type: 'services', mode: 'published', limit: 4, sort: 'name-asc' },
      },
      {
        id: 'shop-benefits',
        type: 'benefits',
        settings: {
          heading: 'More than a place to shop',
          items: [
            { title: 'Curated products', description: 'A focused range selected by people who know it.' },
            { title: 'Expert support', description: 'Book a session when you need personal advice.' },
          ],
        },
      },
      {
        id: 'booking',
        type: 'booking-cta',
        settings: {
          heading: 'Need a recommendation?',
          description: 'Book a one-to-one session with our team.',
          buttonLabel: 'Book a session',
        },
      },
    ],
  }),

  createTemplate({
    id: 'hybrid-care-and-commerce',
    name: 'Care & Commerce',
    category: 'General Business',
    description:
      'A service-led hybrid website that pairs appointment booking with a small, complementary product collection.',
    businessTypes: ['hybrid'],
    tags: ['hybrid', 'appointments', 'products', 'care', 'services'],
    colors: {
      primary: '#54735F', secondary: '#2E4035', accent: '#CF9C74',
      background: '#FBFAF6', surface: '#EDF1E8', text: '#2E4035',
      muted: '#6C786F', border: '#DDE4D9',
    },
    headingFont: 'Lora',
    headingWeight: 600,
    radius: 'large',
    spacing: 'spacious',
    buttonStyle: 'pill',
    navigation: [
      { label: 'Home', type: 'page', target: '/' },
      { label: 'Services', type: 'services', target: '/services' },
      { label: 'Book now', type: 'booking', target: '/booking' },
      { label: 'Shop', type: 'products', target: '/products' },
      { label: 'Contact', type: 'contact', target: '/contact' },
    ],
    sections: [
      {
        id: 'hero',
        type: 'hero',
        settings: {
          eyebrow: 'CARE THAT CONTINUES AT HOME',
          heading: 'Thoughtful service, useful things to take with you.',
          description: 'Book a session with our team and explore products selected to support your routine.',
          alignment: 'center',
          primaryAction: { label: 'Find a service', type: 'navigate', target: '/services' },
          secondaryAction: { label: 'Book an appointment', type: 'booking', target: '/booking' },
        },
      },
      {
        id: 'care-services',
        type: 'service-list',
        settings: { heading: 'Personal services' },
        dataSource: { type: 'services', mode: 'published', limit: 6, sort: 'name-asc' },
      },
      {
        id: 'support-products',
        type: 'featured-products',
        settings: { heading: 'A few helpful essentials', columns: 3 },
        dataSource: { type: 'products', mode: 'newest', limit: 6, sort: 'newest' },
      },
      {
        id: 'approach',
        type: 'rich-text',
        settings: {
          heading: 'Support for the whole journey',
          content: 'Our team pairs practical expertise with carefully chosen products to help you keep making progress.',
        },
      },
      {
        id: 'book-care',
        type: 'booking-cta',
        settings: {
          heading: 'Let’s make a plan that works for you',
          description: 'Choose a service and request a convenient appointment.',
          buttonLabel: 'Book a session',
        },
      },
    ],
  }),
];

export function getStorefrontTemplates({
  businessType,
  category,
  search,
  includeTemplateId,
} = {}) {
  const type = businessType
    ? normalizeBusinessType(businessType)
    : null;
  const selectedCategory = typeof category === 'string' ? category.trim() : '';
  const query = typeof search === 'string'
    ? search.trim().toLowerCase().split(/\s+/).filter(Boolean)
    : [];

  return templates
    .filter((item) =>
      !type ||
      item.businessTypes.includes(type) ||
      (item.id === includeTemplateId && item.legacyBusinessTypes?.includes(type))
    )
    .filter((item) => !selectedCategory || selectedCategory === 'All' || item.category === selectedCategory)
    .filter((item) => {
      if (!query.length) return true;

      const searchable = [
        item.name,
        item.category,
        item.description,
        ...(item.tags || []),
      ]
        .join(' ')
        .toLowerCase();

      return query.every((term) => searchable.includes(term));
    })
    .map((item) => ({
      ...item,
      theme: structuredClone(item.theme),
      layout: structuredClone(item.layout),
      navigation: structuredClone(item.navigation),
      pages: structuredClone(item.pages),
      tags: [...item.tags],
      businessTypes: [...item.businessTypes],
      legacyBusinessTypes: [...(item.legacyBusinessTypes || [])],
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

  if (
    !BUSINESS_TYPES.includes(type) ||
    (!selected.businessTypes.includes(type) &&
      !selected.legacyBusinessTypes?.includes(type))
  ) {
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

const normalizePageSlug = (slug) =>
  String(slug || '').replace(/^\/+|\/+$/g, '') || 'home';

const sameValue = (left, right) =>
  JSON.stringify(left) === JSON.stringify(right);

function preserveEditedValue(nextValue, currentValue, defaultValue) {
  if (currentValue === undefined) return nextValue;
  if (defaultValue === undefined) return currentValue;
  if (sameValue(currentValue, defaultValue)) return nextValue;

  if (
    currentValue &&
    nextValue &&
    defaultValue &&
    typeof currentValue === 'object' &&
    typeof nextValue === 'object' &&
    typeof defaultValue === 'object' &&
    !Array.isArray(currentValue) &&
    !Array.isArray(nextValue) &&
    !Array.isArray(defaultValue)
  ) {
    const merged = { ...nextValue };
    for (const key of Object.keys(currentValue)) {
      merged[key] = preserveEditedValue(
        nextValue[key],
        currentValue[key],
        defaultValue[key]
      );
    }
    return merged;
  }

  return currentValue;
}

function mergeTemplatePages(nextPages, currentPages, previousDefaultPages) {
  const currentBySlug = new Map(
    currentPages.map((page) => [normalizePageSlug(page.slug), page])
  );
  const defaultsBySlug = new Map(
    previousDefaultPages.map((page) => [normalizePageSlug(page.slug), page])
  );
  const nextSlugs = new Set(nextPages.map((page) => normalizePageSlug(page.slug)));

  const pages = nextPages.map((page) => {
    const pageKey = normalizePageSlug(page.slug);
    const oldPage = currentBySlug.get(pageKey);
    if (!oldPage) return page;

    const defaultPage = defaultsBySlug.get(pageKey);
    const defaultsById = new Map(
      (defaultPage?.sections || []).map((section) => [section.id, section])
    );
    const matchedIds = new Set();
    const sections = page.sections.map((section) => {
      let oldSection = oldPage.sections.find(
        (candidate) =>
          candidate.id === section.id &&
          candidate.type === section.type &&
          !matchedIds.has(candidate.id)
      );

      if (!oldSection) {
        oldSection = oldPage.sections.find(
          (candidate) =>
            candidate.type === section.type &&
            defaultsById.has(candidate.id) &&
            !matchedIds.has(candidate.id)
        );
      }

      if (!oldSection) return section;
      matchedIds.add(oldSection.id);
      const oldDefaults = defaultsById.get(oldSection.id);

      return {
        ...section,
        enabled: preserveEditedValue(
          section.enabled,
          oldSection.enabled,
          oldDefaults?.enabled
        ),
        settings: preserveEditedValue(
          section.settings,
          oldSection.settings,
          oldDefaults?.settings
        ),
        dataSource: preserveEditedValue(
          section.dataSource,
          oldSection.dataSource,
          oldDefaults?.dataSource
        ),
        blocks: preserveEditedValue(
          section.blocks,
          oldSection.blocks,
          oldDefaults?.blocks
        ),
      };
    });

    const retainedSections = oldPage.sections.filter((section) => {
      if (matchedIds.has(section.id)) return false;
      const oldDefaults = defaultsById.get(section.id);
      if (!oldDefaults) {
        return !(
          section.type === 'hero' &&
          page.sections.some((candidate) => candidate.type === 'hero')
        );
      }

      const hasEquivalentSection = page.sections.some(
        (candidate) => candidate.type === section.type
      );
      return !hasEquivalentSection && !sameValue(section, oldDefaults);
    });

    return {
      ...page,
      name: preserveEditedValue(page.name, oldPage.name, defaultPage?.name),
      enabled: preserveEditedValue(
        page.enabled,
        oldPage.enabled,
        defaultPage?.enabled
      ),
      settings: preserveEditedValue(
        page.settings,
        oldPage.settings,
        defaultPage?.settings
      ),
      sections: [...sections, ...retainedSections],
    };
  });

  const extraPages = currentPages.filter(
    (page) => !nextSlugs.has(normalizePageSlug(page.slug))
  );

  return [...pages, ...extraPages];
}

export function applyStorefrontTemplate(
  currentConfig,
  templateId,
  {
    businessType = 'product',
    businessName = '',
    preserveExtraPages = true,
  } = {}
) {
  if (
    currentConfig &&
    Number(currentConfig.version) !== 5
  ) {
    throw new Error('Legacy storefronts must be migrated through guided setup.');
  }

  const type = normalizeBusinessType(businessType);
  const nextConfig = createStorefrontFromTemplate({
    businessName,
    businessType: type,
    templateId,
  });

  if (!currentConfig) return nextConfig;

  const current = normalizeStorefront(currentConfig);
  const previousTemplate = getStorefrontTemplate(current.templateId);
  const previousDefaults =
    previousTemplate &&
    (previousTemplate.businessTypes.includes(type) ||
      previousTemplate.legacyBusinessTypes?.includes(type))
      ? createStorefrontFromTemplate({
          businessName,
          businessType: type,
          templateId: previousTemplate.id,
        })
      : null;

  const pages = mergeTemplatePages(
    nextConfig.pages,
    current.pages,
    previousDefaults?.pages || []
  );
  const nextPageSlugs = new Set(
    nextConfig.pages.map((page) => normalizePageSlug(page.slug))
  );
  const retainedPages = preserveExtraPages
    ? pages
    : pages.filter((page) => nextPageSlugs.has(normalizePageSlug(page.slug)));

  return normalizeStorefront({
    ...nextConfig,
    identity: {
      ...nextConfig.identity,
      ...current.identity,
      displayName:
        current.identity.displayName || businessName || nextConfig.identity.displayName,
    },
    contact: { ...nextConfig.contact, ...current.contact },
    seo: { ...nextConfig.seo, ...current.seo },
    socialLinks: current.socialLinks,
    domain: current.domain,
    publishing: current.publishing,
    theme: preserveEditedValue(
      nextConfig.theme,
      current.theme,
      previousDefaults?.theme
    ),
    layout: preserveEditedValue(
      nextConfig.layout,
      current.layout,
      previousDefaults?.layout
    ),
    navigation: {
      primary: preserveEditedValue(
        nextConfig.navigation.primary,
        current.navigation.primary,
        previousDefaults?.navigation.primary
      ),
      footer: preserveEditedValue(
        nextConfig.navigation.footer,
        current.navigation.footer,
        previousDefaults?.navigation.footer
      ),
    },
    pages: retainedPages,
    templateId: nextConfig.templateId,
    version: 5,
  });
}

export default templates;
