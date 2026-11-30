
const MODULES_BY_TYPE = Object.freeze({
  product: ['commerce'],
  service: ['services'],
  restaurant: ['menu'],
  hybrid: ['commerce', 'services', 'menu'],
});

/**
 * Capabilities describe which features a business type can support.
 *
 * These flags define business-type eligibility, not whether every
 * related workflow has already been implemented or activated.
 *
 * Keep this separate from MODULES_BY_TYPE because the existing
 * module API is used by authentication, publishing and public routes.
 */
const BUSINESS_CAPABILITIES_BY_TYPE = Object.freeze({
  product: {
    products: true,
    productCommerce: true,
    services: false,
    serviceBookings: false,
    portfolio: false,
    menu: false,
    foodOrdering: false,
    tableReservations: false,
  },

  service: {
    products: false,
    productCommerce: false,
    services: true,
    serviceBookings: true,
    portfolio: true,
    menu: false,
    foodOrdering: false,
    tableReservations: false,
  },

  restaurant: {
    products: false,
    productCommerce: false,
    services: false,
    serviceBookings: false,
    portfolio: false,
    menu: true,
    foodOrdering: true,
    tableReservations: true,
  },

  hybrid: {
    products: true,
    productCommerce: true,
    services: true,
    serviceBookings: true,
    portfolio: true,
    menu: true,
    foodOrdering: true,
    tableReservations: true,
  },
});

export function businessModulesFor(type = 'product') {
  return [...(MODULES_BY_TYPE[type] || MODULES_BY_TYPE.product)];
}

export function businessCapabilitiesFor(type = 'product') {
  const capabilities =
    BUSINESS_CAPABILITIES_BY_TYPE[type] ||
    BUSINESS_CAPABILITIES_BY_TYPE.product;

  return { ...capabilities };
}
