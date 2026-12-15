
import { Component, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  LayoutTemplate,
  LoaderCircle,
  Palette,
  Store,
  Sparkles,
  X,
} from 'lucide-react';

import { api } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import {
  getStorefrontTemplates,
  getStorefrontTemplate,
  createStorefrontFromTemplate,
} from '@shared/storefront/templates/registry.js';
import {
  normalizeBusinessType,
  normalizeStorefront,
} from '@shared/storefront/contract.js';
import GuidedSectionContent, {
  getGuidedSectionKey,
} from '../../components/storefront/GuidedSectionContent.jsx';
import { StorefrontV5 } from '../StorefrontV5.jsx';

const palettes = [
  { name: 'Zuno Forest', colors: ['#0B3D2E', '#1C6F52', '#D7F36A'] },
  { name: 'Warm Luxury', colors: ['#6E513D', '#2B2622', '#B99A72'] },
  { name: 'Clean Minimal', colors: ['#242424', '#77716B', '#C8A77B'] },
  { name: 'Soft Beauty', colors: ['#A66D78', '#49363B', '#D9B5A9'] },
  { name: 'Natural', colors: ['#667D68', '#293A30', '#C2A77D'] },
  { name: 'Modern Blue', colors: ['#244D68', '#172B3A', '#C59B62'] },
];

const DEFAULT_BRAND_COLORS = {
  primary: '#0B3D2E',
  secondary: '#12201A',
  accent: '#D7F36A',
};

const normalizeHexColor = (value) => {
  const input = String(value || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(input)) {
    return `#${input.split('').map((digit) => `${digit}${digit}`).join('')}`.toUpperCase();
  }
  return /^[0-9a-f]{6}$/i.test(input) ? `#${input.toUpperCase()}` : '';
};

const normalizeBrandColors = (value, fallback = DEFAULT_BRAND_COLORS) =>
  Object.fromEntries(
    COLOR_ROLES.map(({ key }) => [
      key,
      normalizeHexColor(value?.[key]) || fallback[key],
    ])
  );

function hexToHsv(hex) {
  const normalized = normalizeHexColor(hex) || '#000000';
  const red = parseInt(normalized.slice(1, 3), 16) / 255;
  const green = parseInt(normalized.slice(3, 5), 16) / 255;
  const blue = parseInt(normalized.slice(5, 7), 16) / 255;
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const delta = maximum - minimum;
  let hue = 0;

  if (delta) {
    if (maximum === red) hue = ((green - blue) / delta) % 6;
    else if (maximum === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
    hue = (hue * 60 + 360) % 360;
  }

  return {
    hue,
    saturation: maximum ? (delta / maximum) * 100 : 0,
    brightness: maximum * 100,
  };
}

function hsvToHex({ hue, saturation, brightness }) {
  const normalizedHue = ((hue % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, saturation)) / 100;
  const value = Math.max(0, Math.min(100, brightness)) / 100;
  const chroma = value * sat;
  const segment = normalizedHue / 60;
  const secondary = chroma * (1 - Math.abs((segment % 2) - 1));
  const offset = value - chroma;
  const channels = segment < 1
    ? [chroma, secondary, 0]
    : segment < 2
      ? [secondary, chroma, 0]
      : segment < 3
        ? [0, chroma, secondary]
        : segment < 4
          ? [0, secondary, chroma]
          : segment < 5
            ? [secondary, 0, chroma]
            : [chroma, 0, secondary];

  return `#${channels
    .map((channel) =>
      Math.round((channel + offset) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`.toUpperCase();
}

const COLOR_ROLES = [
  { key: 'primary', label: 'Primary' },
  { key: 'secondary', label: 'Secondary' },
  { key: 'accent', label: 'Accent' },
];

const PHONE_PATTERN = /^\+?[0-9\s().-]{7,20}$/;
const SECTION_LABELS = {
  hero: 'Hero section',
  'image-text': 'Image and text section',
  'rich-text': 'Text section',
  'custom-content': 'Custom content section',
  'call-to-action': 'Call to action',
  'image-gallery': 'Image gallery',
  'social-gallery': 'Social gallery',
};

const getRequestError = (error, fallback) => {
  if (error?.status === 0) {
    return {
      kind: 'network',
      message: 'Cannot reach the server. Check your connection and try again.',
    };
  }

  if (error?.status >= 500) {
    return {
      kind: 'server',
      message: error?.message || 'The server could not complete the request. Please try again.',
    };
  }

  if (error?.status >= 400) {
    return {
      kind: 'request',
      message: error?.message || fallback,
    };
  }

  return {
    kind: 'unexpected',
    message: error?.message || fallback,
  };
};

const ERROR_TITLES = {
  validation: 'Check your information',
  network: 'Connection problem',
  server: 'Server error',
  request: 'Request could not be completed',
  unexpected: 'Unexpected error',
};

const getContentValidationErrors = (template, values = {}) => {
  const errors = {};
  const counts = {};

  for (const section of template?.pages?.[0]?.sections || []) {
    if (section.enabled === false || section.type === 'navigation') continue;

    const key = getGuidedSectionKey(section, counts);
    const settings = {
      ...(section.settings || {}),
      ...(values[key] || {}),
    };
    const label = SECTION_LABELS[section.type] || 'Content section';
    const heading = settings.heading ?? settings.title;
    const content = settings.content ?? settings.body;

    if (
      ['hero', 'image-text', 'rich-text', 'custom-content', 'call-to-action']
        .includes(section.type) &&
      !String(heading || '').trim()
    ) {
      errors[`content.${key}.heading`] =
        `${label} needs a heading.`;
    }

    if (
      ['rich-text', 'custom-content'].includes(section.type) &&
      !String(content || '').trim()
    ) {
      errors[`content.${key}.content`] =
        `${label} needs main content.`;
    }

    if (
      ['image-gallery', 'social-gallery'].includes(section.type) &&
      (!Array.isArray(settings.images) || settings.images.length === 0)
    ) {
      errors[`content.${key}.images`] =
        `${label} needs at least one image.`;
    }
  }

  return errors;
};

const focusFirstError = (errors) => {
  const firstKey = Object.keys(errors)[0];
  if (!firstKey) return;

  window.requestAnimationFrame(() => {
    const targets = Array.from(
      document.querySelectorAll('[data-validation-key]')
    );
    const target = targets.find((element) =>
      element.dataset.validationKey === firstKey
    ) || (
      firstKey.startsWith('colors.')
        ? targets.find((element) => element.dataset.validationKey === 'colors')
        : null
    );
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    target?.focus?.();
  });
};

const getFirstInvalidStep = (errors) => {
  const keys = Object.keys(errors);
  if (keys.some((key) => key.startsWith('details.'))) return 0;
  if (keys.some((key) => key.startsWith('colors') || key === 'colors')) return 1;
  if (keys.includes('template')) return 2;
  if (keys.some((key) => key.startsWith('content.'))) return 3;
  return 4;
};

function FieldError({ id, message }) {
  if (!message) return null;

  return (
    <p id={id} role="alert" className="mt-1.5 text-xs font-medium text-red-700">
      {message}
    </p>
  );
}

const steps = [
  { label: 'Business details', icon: Store },
  { label: 'Brand identity', icon: Palette },
  { label: 'Choose a design', icon: LayoutTemplate },
  { label: 'Your content', icon: Sparkles },
  { label: 'Review', icon: CheckCircle2 },
];

const fieldClass =
  'w-full rounded-xl border border-[#DCE2DD] bg-white px-4 py-3 text-sm text-[#12201A] outline-none transition focus:border-[#1C6F52] focus:ring-2 focus:ring-[#1C6F52]/10';

const labelClass =
  'mb-2 block text-xs font-semibold uppercase tracking-wide text-[#68756D]';

const normalizedPageSlug = (slug) =>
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

function mergeTemplateContent(nextConfig, currentConfig, previousDefaults) {
  if (!currentConfig || Number(currentConfig.version) !== 5) return nextConfig;

  const currentPages = new Map(
    currentConfig.pages.map((page) => [normalizedPageSlug(page.slug), page])
  );
  const defaultPages = new Map(
    (previousDefaults?.pages || []).map((page) => [
      normalizedPageSlug(page.slug),
      page,
    ])
  );
  const nextPageSlugs = new Set(
    nextConfig.pages.map((page) => normalizedPageSlug(page.slug))
  );

  const pages = nextConfig.pages.map((page) => {
    const pageKey = normalizedPageSlug(page.slug);
    const oldPage = currentPages.get(pageKey);
    if (!oldPage) return page;

    const defaultPage = defaultPages.get(pageKey);
    const defaultSections = new Map(
      (defaultPage?.sections || []).map((section) => [section.id, section])
    );
    const matchedSections = new Set();
    const sections = page.sections.map((section) => {
      let oldSection = oldPage.sections.find(
        (candidate) =>
          candidate.id === section.id &&
          candidate.type === section.type &&
          !matchedSections.has(candidate.id)
      );

      if (!oldSection) {
        oldSection = oldPage.sections.find(
          (candidate) =>
            candidate.type === section.type &&
            defaultSections.has(candidate.id) &&
            !matchedSections.has(candidate.id)
        );
      }

      if (!oldSection) return section;
      matchedSections.add(oldSection.id);
      const oldDefaults = defaultSections.get(oldSection.id);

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
      if (matchedSections.has(section.id)) return false;
      const oldDefaults = defaultSections.get(section.id);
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

  const extraPages = currentConfig.pages.filter(
    (page) => !nextPageSlugs.has(normalizedPageSlug(page.slug))
  );
  const oldNavigationDefaults = previousDefaults?.navigation;

  return normalizeStorefront({
    ...nextConfig,
    identity: { ...nextConfig.identity, ...currentConfig.identity },
    contact: { ...nextConfig.contact, ...currentConfig.contact },
    seo: { ...nextConfig.seo, ...currentConfig.seo },
    socialLinks: currentConfig.socialLinks,
    domain: currentConfig.domain,
    theme: {
      colors: preserveEditedValue(
        nextConfig.theme.colors,
        currentConfig.theme.colors,
        previousDefaults?.theme.colors
      ),
      typography: preserveEditedValue(
        nextConfig.theme.typography,
        currentConfig.theme.typography,
        previousDefaults?.theme.typography
      ),
      tokens: preserveEditedValue(
        nextConfig.theme.tokens,
        currentConfig.theme.tokens,
        previousDefaults?.theme.tokens
      ),
    },
    layout: preserveEditedValue(
      nextConfig.layout,
      currentConfig.layout,
      previousDefaults?.layout
    ),
    navigation: {
      primary: oldNavigationDefaults &&
      sameValue(
        currentConfig.navigation.primary,
        oldNavigationDefaults.primary
      )
        ? nextConfig.navigation.primary
        : currentConfig.navigation.primary,
      footer: oldNavigationDefaults &&
      sameValue(
        currentConfig.navigation.footer,
        oldNavigationDefaults.footer
      )
        ? nextConfig.navigation.footer
        : currentConfig.navigation.footer,
    },
    pages: [...pages, ...extraPages],
    publishing: currentConfig.publishing,
  });
}

export function BrandColorPicker({
  colors,
  onChange,
  defaultColors,
  onReset,
  onValidityChange,
  validationMessage,
}) {
  const [activeRole, setActiveRole] = useState('primary');
  const [hsv, setHsv] = useState(() => hexToHsv(colors.primary));
  const [hexDraft, setHexDraft] = useState(colors.primary);
  const [hexInvalid, setHexInvalid] = useState(false);
  const hueRingRef = useRef(null);
  const saturationAreaRef = useRef(null);
  const hueDragging = useRef(false);
  const saturationDragging = useRef(false);
  const activeColor = colors[activeRole];
  const roleLabel = COLOR_ROLES.find((role) => role.key === activeRole)?.label;
  const resetIsAvailable = COLOR_ROLES.some(
    (role) => colors[role.key] !== defaultColors[role.key]
  );

  useEffect(() => {
    setHsv(hexToHsv(activeColor));
    setHexDraft(activeColor);
    setHexInvalid(false);
    onValidityChange?.(true);
  }, [activeRole, activeColor]);

  const updateHsv = (next) => {
    const bounded = {
      hue: ((next.hue % 360) + 360) % 360,
      saturation: Math.max(0, Math.min(100, next.saturation)),
      brightness: Math.max(0, Math.min(100, next.brightness)),
    };
    const nextHex = hsvToHex(bounded);
    setHsv(bounded);
    setHexDraft(nextHex);
    setHexInvalid(false);
    onChange(activeRole, nextHex);
  };

  const updateHueFromPointer = (event) => {
    const bounds = hueRingRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const centerX = bounds.left + bounds.width / 2;
    const centerY = bounds.top + bounds.height / 2;
    const x = event.clientX - centerX;
    const y = event.clientY - centerY;
    if (Math.hypot(x, y) < bounds.width * 0.27) return;
    const hue = (Math.atan2(y, x) * 180 / Math.PI + 90 + 360) % 360;
    updateHsv({ ...hsv, hue });
  };

  const updateSaturationFromPointer = (event) => {
    const bounds = saturationAreaRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const saturation = ((event.clientX - bounds.left) / bounds.width) * 100;
    const brightness = 100 - ((event.clientY - bounds.top) / bounds.height) * 100;
    updateHsv({ ...hsv, saturation, brightness });
  };

  const commitHex = (value) => {
    const normalized = normalizeHexColor(value);
    if (!normalized) {
      setHexInvalid(true);
      onValidityChange?.(false);
      return;
    }

    setHexDraft(normalized);
    setHexInvalid(false);
    onValidityChange?.(true);
    setHsv(hexToHsv(normalized));
    onChange(activeRole, normalized);
  };

  return (
    <div className="rounded-2xl border border-[#DCE2DD] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className={labelClass}>Brand colours</p>
          <h3 className="text-lg font-bold text-[#12201A]">Fine-tune your palette</h3>
          <p className="mt-1 text-sm text-[#68756D]">
            Choose a role, then adjust hue, saturation and brightness.
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          disabled={!resetIsAvailable}
          className="rounded-lg border border-[#DCE2DD] px-3 py-2 text-xs font-semibold text-[#405148] transition hover:border-[#1C6F52] hover:text-[#0B3D2E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C6F52] disabled:cursor-not-allowed disabled:opacity-45"
        >
          Reset template colours
        </button>
      </div>

      <div className="mt-6 grid gap-2 sm:grid-cols-3">
        {COLOR_ROLES.map((role) => (
          <button
            key={role.key}
            type="button"
            onClick={() => setActiveRole(role.key)}
            aria-pressed={activeRole === role.key}
            className={`flex min-h-14 items-center justify-between rounded-xl border px-4 py-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C6F52] ${
              activeRole === role.key
                ? 'border-[#1C6F52] bg-[#F1F6F2] ring-1 ring-[#1C6F52]'
                : 'border-[#DCE2DD] hover:border-[#9DAFA3]'
            }`}
          >
            <span className="text-sm font-semibold text-[#26372E]">{role.label}</span>
            <span className="flex items-center gap-2">
              <span
                className="h-6 w-6 rounded-full border border-black/10 shadow-sm"
                style={{ backgroundColor: colors[role.key] }}
              />
              <span className="font-mono text-xs text-[#68756D]">{colors[role.key]}</span>
            </span>
          </button>
        ))}
      </div>
      {validationMessage && (
        <p role="alert" className="mt-2 text-xs font-medium text-red-700">
          {validationMessage}
        </p>
      )}

      <div className="mt-6 grid gap-7 lg:grid-cols-[minmax(0,1fr)_230px] lg:items-center">
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-center sm:gap-8">
          <div
            ref={hueRingRef}
            role="slider"
            tabIndex={0}
            aria-label={`${roleLabel} hue`}
            aria-valuemin={0}
            aria-valuemax={359}
            aria-valuenow={Math.round(hsv.hue)}
            aria-valuetext={`${Math.round(hsv.hue)} degrees`}
            onPointerDown={(event) => {
              hueDragging.current = true;
              event.currentTarget.setPointerCapture(event.pointerId);
              updateHueFromPointer(event);
            }}
            onPointerMove={(event) => {
              if (hueDragging.current) updateHueFromPointer(event);
            }}
            onPointerUp={() => { hueDragging.current = false; }}
            onPointerCancel={() => { hueDragging.current = false; }}
            onKeyDown={(event) => {
              const increments = {
                ArrowRight: 1,
                ArrowUp: 1,
                ArrowLeft: -1,
                ArrowDown: -1,
              };
              if (typeof increments[event.key] !== 'number') return;
              event.preventDefault();
              updateHsv({
                ...hsv,
                hue: hsv.hue + increments[event.key] * (event.shiftKey ? 10 : 1),
              });
            }}
            className="relative h-36 w-36 shrink-0 cursor-pointer touch-none rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1C6F52]"
            style={{
              background: 'conic-gradient(#ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
            }}
          >
            <span className="pointer-events-none absolute inset-[19px] rounded-full border-[8px] border-white bg-white shadow-inner" />
            <span
              className="pointer-events-none absolute left-1/2 top-1/2 h-5 w-5 rounded-full border-[3px] border-white shadow-md"
              style={{
                backgroundColor: hsvToHex({ ...hsv, saturation: 100, brightness: 100 }),
                transform: `translate(-50%, -50%) rotate(${hsv.hue}deg) translateY(-55px)`,
              }}
            />
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] font-bold uppercase tracking-wider text-[#68756D]">
              Hue
            </span>
          </div>

          <div
            ref={saturationAreaRef}
            role="slider"
            tabIndex={0}
            aria-label={`${roleLabel} saturation and brightness`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(hsv.saturation)}
            aria-valuetext={`${Math.round(hsv.saturation)}% saturation, ${Math.round(hsv.brightness)}% brightness`}
            onPointerDown={(event) => {
              saturationDragging.current = true;
              event.currentTarget.setPointerCapture(event.pointerId);
              updateSaturationFromPointer(event);
            }}
            onPointerMove={(event) => {
              if (saturationDragging.current) updateSaturationFromPointer(event);
            }}
            onPointerUp={() => { saturationDragging.current = false; }}
            onPointerCancel={() => { saturationDragging.current = false; }}
            onKeyDown={(event) => {
              const increments = {
                ArrowRight: { saturation: 1 },
                ArrowLeft: { saturation: -1 },
                ArrowUp: { brightness: 1 },
                ArrowDown: { brightness: -1 },
              };
              const increment = increments[event.key];
              if (!increment) return;
              event.preventDefault();
              const multiplier = event.shiftKey ? 10 : 1;
              updateHsv({
                ...hsv,
                saturation: hsv.saturation + (increment.saturation || 0) * multiplier,
                brightness: hsv.brightness + (increment.brightness || 0) * multiplier,
              });
            }}
            className="relative h-36 w-full max-w-[280px] cursor-crosshair touch-none overflow-hidden rounded-xl border border-black/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C6F52]"
            style={{
              backgroundColor: `hsl(${hsv.hue} 100% 50%)`,
              backgroundImage: 'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)',
            }}
          >
            <span
              className="pointer-events-none absolute h-5 w-5 rounded-full border-2 border-white shadow-[0_1px_6px_rgba(0,0,0,.45)]"
              style={{
                left: `${hsv.saturation}%`,
                top: `${100 - hsv.brightness}%`,
                backgroundColor: activeColor,
                transform: 'translate(-50%, -50%)',
              }}
            />
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-xl bg-[#F6F8F6] p-4">
          <span
            className="h-14 w-14 shrink-0 rounded-xl border border-black/10 shadow-sm"
            style={{ backgroundColor: activeColor }}
            aria-label={`Selected ${roleLabel.toLowerCase()} color ${activeColor}`}
          />
          <div className="min-w-0 flex-1">
            <label htmlFor="brand-color-hex" className={labelClass}>
              {roleLabel} HEX
            </label>
            <input
              id="brand-color-hex"
              value={hexDraft}
              onChange={(event) => {
                const nextDraft = event.target.value.slice(0, 7);
                setHexDraft(nextDraft);
                setHexInvalid(false);
                onValidityChange?.(true);
                if (/^#?[0-9a-f]{6}$/i.test(nextDraft)) {
                  const normalized = normalizeHexColor(nextDraft);
                  setHsv(hexToHsv(normalized));
                  onChange(activeRole, normalized);
                }
              }}
              onBlur={() => {
                const normalized = normalizeHexColor(hexDraft);
                if (!normalized) {
                  setHexInvalid(true);
                  onValidityChange?.(false);
                } else {
                  commitHex(hexDraft);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  commitHex(hexDraft);
                  event.currentTarget.blur();
                }
              }}
              aria-invalid={hexInvalid}
              aria-describedby={hexInvalid ? 'brand-color-error' : undefined}
              autoComplete="off"
              spellCheck="false"
              maxLength={7}
              className={`w-full rounded-lg border bg-white px-3 py-2.5 font-mono text-sm uppercase text-[#12201A] outline-none transition focus:ring-2 ${
                hexInvalid
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                  : 'border-[#DCE2DD] focus:border-[#1C6F52] focus:ring-[#1C6F52]/10'
              }`}
            />
            {hexInvalid ? (
              <p id="brand-color-error" className="mt-1 text-xs text-red-700">
                Enter a valid 3- or 6-digit HEX colour.
              </p>
            ) : (
              <p className="mt-1 text-xs text-[#68756D]">
                Example: #1C6F52
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 border-t border-[#E8ECE9] pt-5">
        <p className={labelClass}>Preset palettes</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {palettes.map((palette) => (
            <button
              key={palette.name}
              type="button"
              onClick={() => onChange(null, palette.colors)}
              className="flex min-h-14 items-center gap-3 rounded-xl border border-[#DCE2DD] px-3 py-2 text-left transition hover:border-[#1C6F52] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C6F52]"
            >
              <span className="flex h-7 w-14 overflow-hidden rounded-md border border-black/5">
                {palette.colors.map((color) => (
                  <span key={color} className="flex-1" style={{ backgroundColor: color }} />
                ))}
              </span>
              <span className="text-xs font-semibold text-[#26372E]">{palette.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function TemplateCard({ item, selected, onClick }) {
  const theme = item.theme || {};
  const colors = theme.colors || {};
  const sections = item.pages?.[0]?.sections || [];
  const hero = sections.find((section) => section.type === 'hero');
  const content = sections.filter(
    (section) => !['announcement', 'navigation', 'footer'].includes(section.type)
  );

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group overflow-hidden rounded-2xl border bg-white text-left transition ${
        selected
          ? 'border-[#1C6F52] ring-2 ring-[#1C6F52]/15'
          : 'border-[#DCE2DD] hover:-translate-y-0.5 hover:border-[#9BA99F] hover:shadow-lg'
      }`}
    >
      <div
        className="relative h-44 overflow-hidden p-3"
        style={{ background: colors.background || '#F6F7F5' }}
      >
        <div
          className="mx-auto h-full max-w-[250px] overflow-hidden rounded-lg border border-black/10 shadow-lg"
          style={{
            background: colors.background || '#FFFFFF',
            color: colors.text || '#222222',
          }}
        >
          <div
            className="flex h-7 items-center justify-between border-b px-3"
            style={{ borderColor: colors.border || '#E5E7EB' }}
          >
            <span className="text-[8px] font-bold tracking-wide">YOUR BRAND</span>
            <span className="text-[7px]">MENU　☰</span>
          </div>

          <div
            className="flex h-[82px] flex-col justify-center px-4"
            style={{
              background: colors.surface || '#F0F0F0',
            }}
          >
            <span
              className="mb-1 text-[6px] font-bold uppercase tracking-widest"
              style={{ color: colors.primary }}
            >
              {item.category}
            </span>
            <span className="max-w-[170px] text-[12px] font-bold leading-tight">
              {hero?.settings?.heading || item.name}
            </span>
            <span
              className="mt-2 w-fit rounded px-2 py-1 text-[6px] font-semibold text-white"
              style={{ background: colors.primary }}
            >
              EXPLORE
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 p-3">
            {content.slice(0, 3).map((section, index) => (
              <div key={`${section.type}-${index}`}>
                <div
                  className="h-8 rounded-sm"
                  style={{
                    background:
                      index === 1
                        ? colors.accent
                        : colors.surface || '#EEEEEE',
                  }}
                />
                <div
                  className="mt-1 h-1 w-4/5 rounded"
                  style={{ background: colors.text, opacity: 0.45 }}
                />
                <div
                  className="mt-1 h-1 w-1/2 rounded"
                  style={{ background: colors.text, opacity: 0.2 }}
                />
              </div>
            ))}
          </div>
        </div>

        {selected && (
          <div className="absolute right-5 top-5 flex h-7 w-7 items-center justify-center rounded-full bg-[#1C6F52] text-white shadow">
            <Check size={15} />
          </div>
        )}
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[#12201A]">{item.name}</p>
            <p className="mt-1 text-xs leading-5 text-[#68756D]">
              {item.description}
            </p>
          </div>
          <div className="flex shrink-0 gap-1">
            {[colors.primary, colors.secondary, colors.accent].map(
              (color, index) => (
                <span
                  key={index}
                  className="h-3 w-3 rounded-full border border-black/10"
                  style={{ background: color }}
                />
              )
            )}
          </div>
        </div>
      </div>
    </button>
  );
}

class StorefrontPreviewErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error(
      'Guided storefront preview failed:',
      error,
      errorInfo.componentStack
    );
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-64 flex-col items-center justify-center gap-4 p-6 text-center"
        >
          <p className="text-sm font-semibold text-red-700">
            The storefront preview couldn’t be displayed. Your setup data is
            still here.
          </p>
          <button
            type="button"
            onClick={this.props.onRetry}
            className="rounded-xl bg-[#0B3D2E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1C6F52]"
          >
            Retry preview
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default function GuidedStorefrontSetup() {
  const { ctx, refresh } = useAuth();
  const business = ctx?.business || {};
  const businessType = business.businessType || 'product';

  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [publishErrorKind, setPublishErrorKind] = useState('');
  const [error, setError] = useState('');
  const [errorKind, setErrorKind] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [colorsValid, setColorsValid] = useState(true);
  const [published, setPublished] = useState(Boolean(business.storePublished));
  const savingRef = useRef(false);
  const publishingRef = useRef(false);
  const [savedTemplateId, setSavedTemplateId] = useState('');
  const [savedConfig, setSavedConfig] = useState(null);
  const [hasLegacyConfig, setHasLegacyConfig] = useState(false);
  const [sectionOverrides, setSectionOverrides] = useState({});
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [templateId, setTemplateId] = useState('');

  const compatibleTemplates = useMemo(
    () => getStorefrontTemplates({ businessType, includeTemplateId: templateId }),
    [businessType, templateId]
  );
  const categories = useMemo(
    () => ['All', ...new Set(compatibleTemplates.map((item) => item.category))],
    [compatibleTemplates]
  );
  const [category, setCategory] = useState('All');

  const [details, setDetails] = useState({
    name: business.name || '',
    category: business.category || '',
    tagline: business.tagline || '',
    description: business.about || '',
    phone: business.phone || '',
    whatsapp: business.whatsapp || '',
    address: business.address || '',
  });

  const [colors, setColors] = useState(DEFAULT_BRAND_COLORS);
  const [colorsCustomized, setColorsCustomized] = useState(false);

  const [announcement, setAnnouncement] = useState('');

  const templates = useMemo(
    () => compatibleTemplates.filter(
      (item) => category === 'All' || item.category === category
    ),
    [compatibleTemplates, category]
  );

  const selectedTemplate = compatibleTemplates.find(
    (item) => item.id === templateId
  );

  const previewConfig = useMemo(() => {
    if (!selectedTemplate) return null;

    let config = createStorefrontFromTemplate({
      businessType,
      businessName: details.name,
      templateId: selectedTemplate.id,
    });

    let previousDefaults = null;
    if (
      savedConfig &&
      Number(savedConfig.version) === 5 &&
      savedConfig.templateId
    ) {
      const previousTemplate = getStorefrontTemplate(savedConfig.templateId);
      if (
        previousTemplate &&
        (
          previousTemplate.businessTypes.includes(
            normalizeBusinessType(businessType)
          ) ||
          previousTemplate.legacyBusinessTypes?.includes(
            normalizeBusinessType(businessType)
          )
        )
      ) {
        previousDefaults = createStorefrontFromTemplate({
          businessType,
          businessName: details.name,
          templateId: previousTemplate.id,
        });
      }
      config = mergeTemplateContent(config, savedConfig, previousDefaults);
    }

    config.pages = config.pages.map((page, pageIndex) => {
      if (page.type !== 'home' && pageIndex !== 0) return page;
      const counts = {};

      return {
        ...page,
        sections: page.sections.map((section) => {
          const sectionKey = getGuidedSectionKey(section, counts);
          return {
            ...section,
            settings: {
              ...section.settings,
              ...(sectionOverrides[sectionKey] || {}),
            },
          };
        }),
      };
    });

    return normalizeStorefront({
      ...config,
      version: 5,
      templateId: selectedTemplate.id,
      identity: {
        ...config.identity,
        displayName: details.name.trim(),
        tagline: details.tagline.trim(),
        description: details.description.trim(),
        announcement: announcement.trim(),
      },
      contact: {
        ...config.contact,
        phone: details.phone.trim(),
        whatsapp: details.whatsapp.trim(),
        address: details.address.trim(),
      },
      theme: {
        ...config.theme,
        colors: {
          ...config.theme.colors,
          primary: colors.primary,
          secondary: colors.secondary,
          accent: colors.accent,
        },
      },
    });
  }, [
    selectedTemplate,
    businessType,
    details,
    colors,
    announcement,
    sectionOverrides,
    savedConfig,
  ]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const result = await api('/businesses/current/storefront', {
          biz: true,
        });

        if (cancelled) return;

        const saved = result.storefront || {};
        const config = saved.config || saved;
        const savedV5Config = Number(config.version) === 5
          ? normalizeStorefront(config)
          : null;
        const savedTemplate = savedV5Config
          ? getStorefrontTemplate(savedV5Config.templateId)
          : null;
        const normalizedType = normalizeBusinessType(businessType);
        const savedTemplateIsCompatible = savedTemplate &&
          (
            savedTemplate.businessTypes.includes(normalizedType) ||
            savedTemplate.legacyBusinessTypes?.includes(normalizedType)
          );
        const persistedTemplateId = savedTemplateIsCompatible
          ? savedV5Config.templateId
          : '';

        setSavedConfig(savedV5Config);
        setSavedTemplateId(persistedTemplateId);
        setTemplateId(persistedTemplateId);
        setHasLegacyConfig(
          !savedV5Config &&
          Number(config.version) !== 5 &&
          ((saved.config && Object.keys(config).length > 0) ||
            (Array.isArray(config.pages) && config.pages.length > 0))
        );

        if (savedV5Config) {
          setDetails((current) => ({
            ...current,
            name: savedV5Config.identity.displayName || current.name,
            tagline: savedV5Config.identity.tagline || current.tagline,
            description:
              savedV5Config.identity.description || current.description,
            phone: savedV5Config.contact.phone || current.phone,
            whatsapp: savedV5Config.contact.whatsapp || current.whatsapp,
            address: savedV5Config.contact.address || current.address,
          }));
          setAnnouncement(savedV5Config.identity.announcement || '');
        }

        if (saved.guided) {
          const guided = saved.guided;
          const availableCategories = getStorefrontTemplates({ businessType })
            .map((item) => item.category);

          setDetails((current) => ({ ...current, ...(guided.details || {}) }));
          if (availableCategories.includes(guided.category)) {
            setCategory(guided.category);
          }
          setAnnouncement(guided.announcement || '');

          if (guided.colors) {
            setColors(normalizeBrandColors(
              guided.colors,
              savedTemplate?.theme.colors || DEFAULT_BRAND_COLORS
            ));
            setColorsCustomized(
              !savedTemplate ||
              ['primary', 'secondary', 'accent'].some(
                (key) =>
                  normalizeHexColor(guided.colors[key]) !==
                  savedTemplate.theme.colors[key]
              )
            );
          }
        } else if (savedV5Config) {
          setColors(normalizeBrandColors(
            savedV5Config.theme.colors,
            savedTemplate?.theme.colors || DEFAULT_BRAND_COLORS
          ));
          setColorsCustomized(
            !savedTemplate ||
            ['primary', 'secondary', 'accent'].some(
              (key) =>
                savedV5Config.theme.colors[key] !==
                savedTemplate.theme.colors[key]
            )
          );
        } else if (config.theme) {
          setColors(normalizeBrandColors({
            primary: config.theme.primaryColor,
            secondary: config.theme.secondaryColor,
            accent: config.theme.accentColor,
          }));
          setColorsCustomized(true);
        }
      } catch (err) {
        if (!cancelled) {
          const requestError = getRequestError(
            err,
            'Could not load storefront settings.'
          );
          setErrorKind(requestError.kind);
          setError(requestError.message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [business._id, businessType]);

  useEffect(() => {
    setPublished(Boolean(business.storePublished));
  }, [business.storePublished]);

  useEffect(() => {
    if (
      templateId &&
      !compatibleTemplates.some((item) => item.id === templateId)
    ) {
      setTemplateId('');
    }
  }, [businessType, compatibleTemplates, templateId]);

  const chooseTemplate = (template) => {
    if (previewConfig) {
      setSavedConfig(previewConfig);
      setSectionOverrides({});
    }
    setTemplateId(template.id);
    setFieldErrors((current) => {
      const next = { ...current };
      delete next.template;
      return next;
    });
    if (!colorsCustomized) {
      setColors({
        primary: template.theme.colors.primary,
        secondary: template.theme.colors.secondary,
        accent: template.theme.colors.accent,
      });
    }
  };

  const updateDetails = (key, value) => {
    setDetails((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[`details.${key}`];
      return next;
    });
  };

  const updateColor = (key, value) => {
    if (Array.isArray(value)) {
      setColors(normalizeBrandColors({
        primary: value[0],
        secondary: value[1],
        accent: value[2],
      }));
      setColorsCustomized(true);
      return;
    }

    if (!COLOR_ROLES.some((role) => role.key === key)) return;
    const normalized = normalizeHexColor(value);
    if (!normalized) return;

    setColors((current) => ({ ...current, [key]: normalized }));
    setColorsCustomized(true);
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[`colors.${key}`];
      return next;
    });
  };

  const resetTemplateColors = () => {
    setColors(normalizeBrandColors(
      selectedTemplate?.theme.colors,
      DEFAULT_BRAND_COLORS
    ));
    setColorsCustomized(false);
    setColorsValid(true);
    setFieldErrors((current) => {
      const next = { ...current };
      delete next['colors.primary'];
      delete next['colors.secondary'];
      delete next['colors.accent'];
      delete next.colors;
      return next;
    });
  };

  const updateSectionOverrides = (nextValues) => {
    setSectionOverrides(nextValues);
    setFieldErrors((current) => {
      const next = {};
      for (const [key, value] of Object.entries(current)) {
        if (!key.startsWith('content.')) next[key] = value;
      }
      return next;
    });
  };

  const validateStep = (targetStep) => {
    const errors = {};

    if (targetStep === 0 || targetStep === 4) {
      if (details.name.trim().length < 2) {
        errors['details.name'] = 'Enter a business name with at least 2 characters.';
      }
      if (details.category.trim().length < 2) {
        errors['details.category'] = 'Enter your business category.';
      }
      if (!PHONE_PATTERN.test(details.phone.trim())) {
        errors['details.phone'] = 'Enter a valid phone number with 7 to 20 digits.';
      }
      if (
        details.whatsapp.trim() &&
        !PHONE_PATTERN.test(details.whatsapp.trim())
      ) {
        errors['details.whatsapp'] = 'Enter a valid WhatsApp number.';
      }
      if (details.address.trim().length < 3) {
        errors['details.address'] = 'Enter your business address or service area.';
      }
    }

    if (targetStep === 1 || targetStep === 4) {
      for (const role of COLOR_ROLES) {
        if (!normalizeHexColor(colors[role.key])) {
          errors[`colors.${role.key}`] = `Choose a valid ${role.label.toLowerCase()} colour.`;
        }
      }
      if (!colorsValid) {
        errors.colors = 'Correct the invalid HEX colour before continuing.';
      }
    }

    if (targetStep === 2 || targetStep === 4) {
      if (!selectedTemplate) {
        errors.template = 'Choose a storefront design before continuing.';
      }
    }

    if (targetStep === 3 || targetStep === 4) {
      Object.assign(
        errors,
        getContentValidationErrors(previewConfig, sectionOverrides)
      );
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      setErrorKind('validation');
      setError('Please correct the highlighted fields before continuing.');
      focusFirstError(errors);
      return errors;
    }

    setErrorKind('');
    setError('');
    return {};
  };

  const canContinue = () => Object.keys(validateStep(step)).length === 0;

  const togglePublishing = async () => {
    if (publishingRef.current) return;

    const publish = !published;
    if (publish && (!selectedTemplate || savedTemplateId !== templateId)) {
      setPublishErrorKind('request');
      setPublishError('Save a compatible V5 template before publishing.');
      return;
    }

    const validationErrors = publish ? validateStep(4) : {};
    if (Object.keys(validationErrors).length) {
      setStep(getFirstInvalidStep(validationErrors));
      return;
    }

    publishingRef.current = true;
    setPublishing(true);
    setPublishErrorKind('');
    setPublishError('');
    setNotice('');

    try {
      const result = await api('/businesses/current/publish', {
        method: 'POST',
        biz: true,
        body: { publish },
      });

      if (typeof result?.business?.storePublished !== 'boolean') {
        throw new Error('The server did not confirm the publishing change.');
      }
      if (result.business.storePublished !== publish) {
        throw new Error('The server did not confirm the requested publishing status.');
      }

      setPublished(publish);
      setNotice(
        publish
          ? 'Your storefront is now live.'
          : 'Your storefront has been unpublished.'
      );

      try {
        await refresh();
      } catch {
        setPublishErrorKind('network');
        setPublishError(
          'The change was saved, but the latest account status could not be refreshed.'
        );
      }
    } catch (err) {
      const requestError = getRequestError(
        err,
        'Could not update your storefront publishing status.'
      );
      setPublishErrorKind(requestError.kind);
      setPublishError(requestError.message);
    } finally {
      publishingRef.current = false;
      setPublishing(false);
    }
  };

 
const save = async () => {
  if (savingRef.current) return;

  const validationErrors = validateStep(4);

  if (Object.keys(validationErrors).length) {
    setStep(getFirstInvalidStep(validationErrors));
    return;
  }

  if (
    hasLegacyConfig &&
    !window.confirm(
      'Saving this V5 storefront replaces the existing legacy storefront layout. Your products, services and orders are not affected. Continue?'
    )
  ) {
    return;
  }

  savingRef.current = true;
  setSaving(true);
  setErrorKind('');
  setError('');
  setNotice('');

  try {
    const config = normalizeStorefront({
      ...previewConfig,
      version: 5,
      templateId: selectedTemplate.id,
    });

    const guided = {
      version: 1,
      category,
      details: {
        ...details,
        name: details.name.trim(),
        category: details.category.trim(),
        tagline: details.tagline.trim(),
        description: details.description.trim(),
        phone: details.phone.trim(),
        whatsapp: details.whatsapp.trim(),
        address: details.address.trim(),
      },
      colors,
      announcement: announcement.trim(),
      completedAt: new Date().toISOString(),
    };

    // First persist the actual business profile.
    // The backend uses these fields when validating publication.
    await api('/businesses/current', {
      method: 'PATCH',
      biz: true,
      body: {
        name: details.name.trim(),
        category: details.category.trim(),
        description: details.description.trim(),
        phone: details.phone.trim(),
        serviceArea: details.address.trim(),
      },
    });

    // Then save the storefront design and guided setup.
    const result = await api('/businesses/current/storefront', {
      method: 'PUT',
      biz: true,
      body: {
        templateId: selectedTemplate.id,
        config,
        guided,
      },
    });

    const persisted = result?.storefront;

    if (
      Number(persisted?.config?.version) !== 5 ||
      persisted?.templateId !== selectedTemplate.id
    ) {
      throw new Error(
        'The server did not confirm the saved storefront configuration.'
      );
    }

    setSavedTemplateId(selectedTemplate.id);
    setSavedConfig(config);
    setHasLegacyConfig(false);

    setNotice('Your storefront setup has been saved.');

    try {
      await refresh();
    } catch {
      setErrorKind('network');
      setError(
        'Your storefront was saved, but the latest account status could not be refreshed.'
      );
    }
  } catch (err) {
    const requestError = getRequestError(
      err,
      'Could not save your storefront.'
    );

    setErrorKind(requestError.kind);
    setError(requestError.message);
  } finally {
    savingRef.current = false;
    setSaving(false);
  }
};


  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-sm text-[#68756D]">
        <LoaderCircle className="animate-spin" size={18} />
        Loading your storefront setup…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7F5] px-4 py-7 sm:px-7 lg:px-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-[#0B3D2E]">
              <Store size={18} />
              Zuno storefront
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#12201A] sm:text-3xl">
              Set up your online presence.
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#68756D]">
              Add your business details, choose your brand look and select a
              design that fits what you do.
            </p>
          </div>

          <div className="rounded-xl border border-[#DCE2DD] bg-white px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#68756D]">
              Setup progress
            </p>
            <p className="mt-1 text-sm font-bold text-[#12201A]">
              Step {step + 1} of {steps.length}
            </p>
          </div>
        </header>

        <div className="mb-7 rounded-2xl border border-[#DCE2DD] bg-white p-5">
  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-bold text-[#12201A]">
          Storefront status
        </h2>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            published
              ? 'bg-[#EAF1EC] text-[#0B3D2E]'
              : 'bg-[#F1F2F0] text-[#68756D]'
          }`}
        >
          {published ? 'Published' : 'Draft'}
        </span>
      </div>

      <p className="mt-2 break-all text-sm text-[#68756D]">
        {business.slug
          ? `https://www.zuno.com.ng/s/${business.slug}`
          : 'Your storefront address will appear here.'}
      </p>

      {published && business.slug && (
        <a
          href={`/s/${business.slug}`}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-flex text-xs font-semibold text-[#1C6F52] hover:underline"
        >
          Open live storefront ↗
        </a>
      )}
    </div>

    <button
      type="button"
      onClick={togglePublishing}
      disabled={
        publishing ||
        !business.slug ||
        (!published &&
          (!selectedTemplate || savedTemplateId !== templateId))
      }
      className={`shrink-0 rounded-xl px-5 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
        published
          ? 'border border-[#DCE2DD] bg-white text-[#68756D] hover:bg-[#F6F7F5]'
          : 'bg-[#0B3D2E] text-white hover:bg-[#1C6F52]'
      }`}
    >
      {publishing
        ? 'Updating…'
        : published
          ? 'Unpublish storefront'
          : 'Publish storefront'}
    </button>
  </div>

  {!published &&
    (!selectedTemplate || savedTemplateId !== templateId) && (
    <p className="mt-3 text-xs text-[#87928A]">
      Save the selected V5 design before publishing.
    </p>
  )}
  {hasLegacyConfig && (
    <p className="mt-3 text-xs text-amber-700">
      Your existing legacy storefront stays unchanged until you choose a V5 design and confirm saving it.
    </p>
  )}

  {publishError && (
    <div role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      <p className="font-semibold">
        {ERROR_TITLES[publishErrorKind] || 'Publishing error'}
      </p>
      <p className="mt-1">{publishError}</p>
    </div>
  )}
</div>

        <div className="mb-8 grid grid-cols-4 gap-2">
          {steps.map((item, index) => {
            const Icon = item.icon;
            const active = index === step;
            const complete = index < step;

            return (
              <button
                type="button"
                key={item.label}
                onClick={() => index < step && setStep(index)}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-[#0B3D2E] bg-[#0B3D2E] text-white'
                    : complete
                      ? 'border-[#C8D8CE] bg-[#EAF1EC] text-[#0B3D2E]'
                      : 'border-[#DCE2DD] bg-white text-[#87928A]'
                }`}
              >
                <div className="flex items-center gap-2">
                  {complete ? <Check size={16} /> : <Icon size={16} />}
                  <span className="hidden text-xs font-semibold sm:inline">
                    {item.label}
                  </span>
                  <span className="text-xs font-semibold sm:hidden">
                    {index + 1}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <main className="rounded-3xl border border-[#E0E5E1] bg-white p-5 shadow-sm sm:p-8">

{errorKind === 'validation' &&
  Object.keys(fieldErrors).length > 0 && (
    <div
      role="alert"
      className="mb-7 rounded-xl border border-red-200 bg-red-50 p-4"
    >
      <p className="text-sm font-semibold text-red-800">
        Complete these details before continuing:
      </p>

      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-700">
        {Object.entries(fieldErrors).map(([key, message]) => (
          <li key={key}>{message}</li>
        ))}
      </ul>
    </div>
  )}

          {step === 0 && (
            <section>
              <div className="mb-7">
                <p className="text-xs font-bold uppercase tracking-widest text-[#1C6F52]">
                  Step 01 — Your business
                </p>
                <h2 className="mt-2 text-xl font-bold text-[#12201A]">
                  Let's introduce your business.
                </h2>
                <p className="mt-2 text-sm text-[#68756D]">
                  These details help customers understand who you are and what
                  you offer.
                </p>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className={labelClass}>Business name *</label>
                  <input
                    id="details-name"
                    data-validation-key="details.name"
                    aria-invalid={Boolean(fieldErrors['details.name'])}
                    aria-describedby={
                      fieldErrors['details.name'] ? 'details-name-error' : undefined
                    }
                    className={`${fieldClass} ${
                      fieldErrors['details.name']
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                        : ''
                    }`}
                    value={details.name}
                    onChange={(e) => updateDetails('name', e.target.value)}
                    placeholder="e.g. The Style House"
                  />
                  <FieldError
                    id="details-name-error"
                    message={fieldErrors['details.name']}
                  />
                </div>

                <div>
                  <label className={labelClass}>Business category *</label>
                  <input
                    id="details-category"
                    data-validation-key="details.category"
                    aria-invalid={Boolean(fieldErrors['details.category'])}
                    aria-describedby={
                      fieldErrors['details.category']
                        ? 'details-category-error'
                        : undefined
                    }
                    className={`${fieldClass} ${
                      fieldErrors['details.category']
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                        : ''
                    }`}
                    value={details.category}
                    onChange={(e) => updateDetails('category', e.target.value)}
                    placeholder="e.g. Fashion, catering, consulting"
                  />
                  <FieldError
                    id="details-category-error"
                    message={fieldErrors['details.category']}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className={labelClass}>Short tagline</label>
                  <input
                    className={fieldClass}
                    value={details.tagline}
                    onChange={(e) => updateDetails('tagline', e.target.value)}
                    placeholder="A short line that captures your business"
                    maxLength={140}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className={labelClass}>About your business</label>
                  <textarea
                    className={`${fieldClass} min-h-32 resize-y`}
                    value={details.description}
                    onChange={(e) => updateDetails('description', e.target.value)}
                    placeholder="Tell customers what you do, who you serve and what makes your business different."
                    maxLength={2000}
                  />
                </div>

                <div>
                  <label className={labelClass}>Phone number *</label>
                  <input
                    id="details-phone"
                    data-validation-key="details.phone"
                    aria-invalid={Boolean(fieldErrors['details.phone'])}
                    aria-describedby={
                      fieldErrors['details.phone'] ? 'details-phone-error' : undefined
                    }
                    className={`${fieldClass} ${
                      fieldErrors['details.phone']
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                        : ''
                    }`}
                    value={details.phone}
                    onChange={(e) => updateDetails('phone', e.target.value)}
                    placeholder="+234..."
                  />
                  <FieldError
                    id="details-phone-error"
                    message={fieldErrors['details.phone']}
                  />
                </div>

                <div>
                  <label className={labelClass}>WhatsApp number</label>
                  <input
                    id="details-whatsapp"
                    data-validation-key="details.whatsapp"
                    aria-invalid={Boolean(fieldErrors['details.whatsapp'])}
                    aria-describedby={
                      fieldErrors['details.whatsapp']
                        ? 'details-whatsapp-error'
                        : undefined
                    }
                    className={`${fieldClass} ${
                      fieldErrors['details.whatsapp']
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                        : ''
                    }`}
                    value={details.whatsapp}
                    onChange={(e) => updateDetails('whatsapp', e.target.value)}
                    placeholder="+234..."
                  />
                  <FieldError
                    id="details-whatsapp-error"
                    message={fieldErrors['details.whatsapp']}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className={labelClass}>Business location or service area *</label>
                  <input
                    id="details-address"
                    data-validation-key="details.address"
                    aria-invalid={Boolean(fieldErrors['details.address'])}
                    aria-describedby={
                      fieldErrors['details.address']
                        ? 'details-address-error'
                        : undefined
                    }
                    className={`${fieldClass} ${
                      fieldErrors['details.address']
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                        : ''
                    }`}
                    value={details.address}
                    onChange={(e) => updateDetails('address', e.target.value)}
                    placeholder="City, state or full business address"
                  />
                  <FieldError
                    id="details-address-error"
                    message={fieldErrors['details.address']}
                  />
                </div>
              </div>
            </section>
          )}

          {step === 1 && (
            <section>
              <div className="mb-7">
                <p className="text-xs font-bold uppercase tracking-widest text-[#1C6F52]">
                  Step 02 — Brand identity
                </p>
                <h2 className="mt-2 text-xl font-bold text-[#12201A]">
                  Give your storefront its look.
                </h2>
                <p className="mt-2 text-sm text-[#68756D]">
                  Pick a palette or enter your own brand colours.
                </p>
              </div>

              <div
                data-validation-key="colors"
                tabIndex={Object.keys(fieldErrors).some((key) =>
                  key.startsWith('colors')
                ) ? -1 : undefined}
              >
                <BrandColorPicker
                  colors={colors}
                  defaultColors={{
                    primary: selectedTemplate?.theme.colors.primary || '#0B3D2E',
                    secondary: selectedTemplate?.theme.colors.secondary || '#12201A',
                    accent: selectedTemplate?.theme.colors.accent || '#D7F36A',
                  }}
                  onChange={updateColor}
                  onReset={resetTemplateColors}
                  onValidityChange={setColorsValid}
                  validationMessage={
                    fieldErrors.colors ||
                    Object.entries(fieldErrors)
                      .find(([key]) => key.startsWith('colors.'))?.[1]
                  }
                />
              </div>

              <div
                className="mt-7 overflow-hidden rounded-2xl p-6"
                style={{ background: colors.secondary, color: '#FFFFFF' }}
              >
                <p className="text-xs font-semibold uppercase tracking-widest opacity-70">
                  Brand preview
                </p>
                <h3 className="mt-3 text-2xl font-bold">
                  {details.name || 'Your business'}
                </h3>
                <p className="mt-2 text-sm opacity-75">
                  {details.tagline || 'Your brand message will appear here.'}
                </p>
                <span
                  className="mt-5 inline-flex rounded-lg px-4 py-2 text-xs font-bold"
                  style={{ background: colors.accent, color: colors.secondary }}
                >
                  Explore
                </span>
              </div>
            </section>
          )}

          {step === 2 && (
            <section>
              <div className="mb-7">
                <p className="text-xs font-bold uppercase tracking-widest text-[#1C6F52]">
                  Step 03 — Storefront design
                </p>
                <h2 className="mt-2 text-xl font-bold text-[#12201A]">
                  Choose a design that fits your business.
                </h2>
                <p className="mt-2 text-sm text-[#68756D]">
                  Your template controls the layout and presentation. Your
                  business information and records stay yours.
                </p>
              </div>

              <div className="mb-6 flex flex-wrap items-center gap-3">
                <label className="text-xs font-semibold text-[#68756D]">
                  Browse category
                </label>
                <select
                  className={`${fieldClass} max-w-xs`}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {categories.map((item) => (
                    <option key={item} value={item}>
                      {item === 'All' ? 'All categories' : item}
                    </option>
                  ))}
                </select>
                <span className="text-xs text-[#87928A]">
                  {templates.length} designs available
                </span>
              </div>

              {fieldErrors.template && (
                <FieldError
                  id="template-selection-error"
                  message={fieldErrors.template}
                />
              )}

              {templates.length ? (
                <div
                  id="template-selection"
                  data-validation-key="template"
                  tabIndex={-1}
                  aria-invalid={Boolean(fieldErrors.template)}
                  className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
                >
                  {templates.map((item) => (
                    <TemplateCard
                      key={item.id}
                      item={item}
                      selected={templateId === item.id}
                      onClick={() => chooseTemplate(item)}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-[#DCE2DD] p-10 text-center">
                  <LayoutTemplate
                    className="mx-auto text-[#87928A]"
                    size={28}
                  />
                  <p className="mt-3 text-sm font-semibold text-[#12201A]">
                    No designs in this category yet
                  </p>
                  <button
                    type="button"
                    onClick={() => setCategory('All')}
                    className="mt-3 text-sm font-semibold text-[#1C6F52]"
                  >
                    Browse all designs
                  </button>
                </div>
              )}

              <div className="mt-8">
                <label className={labelClass}>Announcement bar (optional)</label>
                <input
                  className={fieldClass}
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  placeholder="e.g. Free delivery on orders over ₦50,000"
                  maxLength={160}
                />
              </div>
            </section>
          )}

          {step === 3 && (
  <section>
    <div className="mb-7">
      <p className="text-xs font-bold uppercase tracking-widest text-[#1C6F52]">
        Step 04 — Your content
      </p>
      <h2 className="mt-2 text-xl font-bold text-[#12201A]">
        Make the design yours.
      </h2>
      <p className="mt-2 text-sm text-[#68756D]">
        Edit the text and image links in the sections your chosen design uses.
        Your existing catalogue and service records remain separate.
      </p>
    </div>

    <div>
      {Object.keys(fieldErrors).some((key) => key.startsWith('content.')) && (
        <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="text-sm font-semibold text-red-800">
            Complete the highlighted content:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-red-700">
            {Object.entries(fieldErrors)
              .filter(([key]) => key.startsWith('content.'))
              .map(([key, message]) => (
                <li key={key}>{message}</li>
              ))}
          </ul>
        </div>
      )}
      <GuidedSectionContent
        template={previewConfig}
        values={sectionOverrides}
        onChange={updateSectionOverrides}
        fieldErrors={fieldErrors}
      />
    </div>
  </section>
)}

          {step === 4 && (
            <section>
              <div className="mb-7">
                <p className="text-xs font-bold uppercase tracking-widest text-[#1C6F52]">
                  Step 05 — Review
                </p>
                <h2 className="mt-2 text-xl font-bold text-[#12201A]">
                  Your storefront is taking shape.
                </h2>
                <p className="mt-2 text-sm text-[#68756D]">
                  Check your details before saving your setup.
                </p>
              </div>
                              <div className="mt-8 overflow-hidden rounded-2xl border border-[#DCE2DD]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE2DD] bg-[#F6F7F5] px-4 py-3">
                  <div>
                    <p className="text-sm font-bold text-[#12201A]">
                      Live storefront preview
                    </p>
                    <p className="mt-1 text-xs text-[#68756D]">
                      This is how your selected design will appear to customers.
                    </p>
                  </div>

                  <span className="rounded-full bg-[#EAF1EC] px-3 py-1 text-xs font-semibold text-[#0B3D2E]">
                    Preview
                  </span>
                </div>

                <div className="max-h-[850px] overflow-auto bg-[#E9EDE9] p-3 sm:p-5">
                  <div className="bg-[#E9EDE9] p-3 sm:p-5">
  <div className="mb-4 flex items-center justify-center gap-2">
    <button
      type="button"
      onClick={() => setPreviewDevice('desktop')}
      className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
        previewDevice === 'desktop'
          ? 'bg-[#0B3D2E] text-white'
          : 'border border-[#DCE2DD] bg-white text-[#68756D]'
      }`}
    >
      Desktop
    </button>

    <button
      type="button"
      onClick={() => setPreviewDevice('mobile')}
      className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
        previewDevice === 'mobile'
          ? 'bg-[#0B3D2E] text-white'
          : 'border border-[#DCE2DD] bg-white text-[#68756D]'
      }`}
    >
      Mobile
    </button>
  </div>

  <div
    className={`mx-auto overflow-hidden bg-white shadow-xl transition-all duration-300 ${
      previewDevice === 'mobile'
        ? 'max-w-[390px] rounded-[2rem] border-[6px] border-[#202923]'
        : 'max-w-[1100px] rounded-xl'
    }`}
  >
    {previewConfig && (
      <StorefrontPreviewErrorBoundary
        key={previewAttempt}
        onRetry={() => setPreviewAttempt((attempt) => attempt + 1)}
      >
        <StorefrontV5
          pageSlug="home"
          biz={{
            ...business,
            name: details.name,
            category: details.category,
            description: details.description,
            tagline: details.tagline,
            phone: details.phone,
            whatsapp: details.whatsapp,
            address: details.address,
            brandColor: colors.primary,
          }}
          cart={null}
          slug={business.slug || ''}
          storeBase={business.slug ? `/s/${business.slug}` : '/s'}
          storefront={previewConfig}
        />
      </StorefrontPreviewErrorBoundary>
    )}
  </div>
</div>

                </div>
              </div>
              <div className="grid gap-5 md:grid-cols-2">
                <div className="rounded-2xl border border-[#DCE2DD] p-5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#12201A]">
                    <Store size={17} />
                    Business information
                  </div>
                  <h3 className="mt-5 text-xl font-bold text-[#12201A]">
                    {details.name}
                  </h3>
                  <p className="mt-1 text-sm text-[#68756D]">
                    {details.tagline || 'No tagline added'}
                  </p>
                  <p className="mt-4 text-xs leading-5 text-[#68756D]">
                    {details.description || 'No business description added.'}
                  </p>
                  <p className="mt-4 text-xs text-[#68756D]">
                    {details.phone || 'No phone number'} ·{' '}
                    {details.address || 'No address'}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#DCE2DD] p-5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#12201A]">
                    <Palette size={17} />
                    Brand colours
                  </div>
                  <div className="mt-5 flex h-16 overflow-hidden rounded-xl">
                    {Object.values(colors).map((color) => (
                      <span
                        key={color}
                        className="flex-1"
                        style={{ background: color }}
                      />
                    ))}
                  </div>
                  <div className="mt-3 flex justify-between text-[10px] font-semibold uppercase text-[#68756D]">
                    <span>Primary</span>
                    <span>Secondary</span>
                    <span>Accent</span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#DCE2DD] p-5 md:col-span-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#12201A]">
                    <LayoutTemplate size={17} />
                    Selected design
                  </div>
                  {selectedTemplate ? (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-bold text-[#12201A]">
                          {selectedTemplate.name}
                        </p>
                        <p className="mt-1 text-xs text-[#68756D]">
                          {selectedTemplate.category} · {selectedTemplate.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="text-sm font-semibold text-[#1C6F52]"
                      >
                        Change design
                      </button>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-red-600">
                      No design selected.
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-6 rounded-2xl bg-[#F1F5F2] p-4 text-sm text-[#385447]">
                <div className="flex items-start gap-3">
                  <Sparkles size={18} className="mt-0.5 shrink-0" />
                  <p className="leading-6">
                    Saving creates your storefront layout and brand settings.
                    You can continue refining your content and images after
                    this setup.
                  </p>
                </div>
              </div>
            </section>
          )}

          {error && errorKind !== 'validation' && (
            <div className="mt-6 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <div>
                <p className="font-semibold">
                  {ERROR_TITLES[errorKind] || 'Unable to continue'}
                </p>
                <p className="mt-1">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setErrorKind('');
                }}
                aria-label="Dismiss error"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {notice && (
            <div className="mt-6 rounded-xl border border-[#C8D8CE] bg-[#EAF1EC] px-4 py-3 text-sm text-[#0B3D2E]">
              {notice}
            </div>
          )}

          <div className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8ECE9] pt-6">
            <button
              type="button"
              onClick={() => {
                setError('');
                setErrorKind('');
                setNotice('');
                setStep((current) => Math.max(0, current - 1));
              }}
              disabled={step === 0 || saving}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-[#68756D] transition hover:bg-[#F6F7F5] disabled:opacity-30"
            >
              <ArrowLeft size={16} />
              Back
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={() => {
                  if (canContinue()) {
                    setNotice('');
                    setStep((current) => Math.min(4, current + 1));
                  }
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0B3D2E] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#1C6F52]"
              >
                Continue
                <ArrowRight size={16} />
              </button>
            ) : (
              <button
                type="button"
                onClick={save}
                disabled={saving || !selectedTemplate}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0B3D2E] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#1C6F52] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <LoaderCircle className="animate-spin" size={16} />
                    Saving…
                  </>
                ) : (
                  <>
                    <Check size={16} />
                    Save storefront setup
                  </>
                )}
              </button>
            )}
          </div>
        </main>

        <p className="mt-5 text-center text-xs text-[#87928A]">
          Your products, services, bookings and business records are not changed
          when you switch designs.
        </p>
      </div>
    </div>
  );
}
