// https://nuxt.com/docs/api/configuration/nuxt-config
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { TAG_ICON_OPTIONS } from './shared/constants/tag-icons'
import { isLayeredNuxtStylesheet } from './scripts/nuxt-style-injection'
import { resolveSiteProfile } from './shared/site-profiles'

// This profile is selected per build. The existing blog stays the default.
const siteProfile = resolveSiteProfile(process.env.ENEID_SITE_PROFILE)
const siteProfilePath = fileURLToPath(new URL(`./sites/${siteProfile.id}.ts`, import.meta.url))
const siteIcons = siteProfile.icon
  ? [{ rel: 'icon', type: 'image/svg+xml', href: siteProfile.icon }] as const
  : [
      { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
      { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32.png' },
      { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/favicon-192.png' },
      { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
    ] as const

const nitroPreset = process.env.NITRO_PRESET
  || (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test' ? 'node-server' : 'cloudflare_module')
const usesCloudflarePreset = nitroPreset === 'cloudflare_module'

export default defineNuxtConfig({
  app: {
    head: {
      title: siteProfile.title,
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: siteProfile.description },
        
        // Additional meta tags
        { name: 'theme-color', content: siteProfile.themeColor },
        ...(siteProfile.noIndex ? [{ name: 'robots', content: 'noindex, nofollow' }] : [])
      ],
      link: [
        ...siteIcons,
        { rel: 'preconnect', href: 'https://images.pexels.com' },
        { rel: 'dns-prefetch', href: 'https://images.pexels.com' },
      ]
    }
  },
  compatibilityDate: '2025-12-31',
  // Cloudflare's browser condition selects Jimp's empty stub; use its ESM implementation.
  alias: {
    '#site-profile': siteProfilePath,
    jimp: fileURLToPath(new URL('./node_modules/jimp/dist/esm/index.js', import.meta.url)),
  },
  // Inline the selected data in production so SSR does not emit relative
  // imports from the generated server bundle to shared TypeScript files.
  vite: {
    plugins: [{
      name: 'eneid-site-profile',
      apply: 'build',
      enforce: 'pre',
      load(id) {
        if (id === siteProfilePath) {
          return 'export default ' + JSON.stringify(siteProfile)
        }
      },
    }],
  },
  devtools: { enabled: true },
  css: ['@/styles/main.css', 'uno.css'],
  future: {
    compatibilityVersion: 4,
  },
  nitro: {
    preset: nitroPreset,
  },

  hub: {
    blob: true,
    cache: usesCloudflarePreset
      ? { driver: 'cloudflare-kv-binding', binding: 'CACHE' }
      : true,
    db: usesCloudflarePreset ? { dialect: 'sqlite', driver: 'd1' } : 'sqlite',
    kv: true,
  },

  image: {
    providers: {
      hubblob: {
        name: 'hubblob',
        provider: './providers/hubblob.ts',
      },
    },
  },

  modules: [
    '@nuxt/image',
    '@una-ui/nuxt',
    '@nuxthub/core',
    '@pinia/nuxt',
    'nuxt-auth-utils',
    '@nuxtjs/color-mode',
    '@vueuse/nuxt',
    'nuxt-i18n-micro',
    (_options, nuxt) => {
      // UnaUI injects these styles unlayered; main.css imports them into named layers.
      nuxt.options.css = nuxt.options.css.filter((entry) => {
        return !isLayeredNuxtStylesheet(entry)
      })
    },
  ],

  i18n: {
    locales: [
      { code: 'en', iso: 'en-US', displayName: 'English', dir: 'ltr' },
      { code: 'fr', iso: 'fr-FR', displayName: 'Français', dir: 'ltr' },
      { code: 'es', iso: 'es-ES', displayName: 'Español', dir: 'ltr' },
      { code: 'de', iso: 'de-DE', displayName: 'Deutsch', dir: 'ltr' },
      { code: 'it', iso: 'it-IT', displayName: 'Italiano', dir: 'ltr' },
    ],
    defaultLocale: 'en',
    strategy: 'prefix_except_default',
    translationDir: 'locales',
    meta: true,
    localeCookie: 'user-locale',
    define: true,
    disablePageLocales: false,
    translationPayloads: {
      prerenderRoutes: false,
    },
    hmr: false,
  },
  
  runtimeConfig: {
    // Private keys (only available on server-side)
    // Cloudflare secrets are injected at runtime; never bake local .env values
    // into a Worker bundle.
    authSecret: usesCloudflarePreset ? '' : process.env.NUXT_AUTH_SECRET ?? '',
    session: {
      password: usesCloudflarePreset ? '' : process.env.NUXT_SESSION_PASSWORD ?? '',
    },
    // Secret key used to authorize clearing the OG cache via GET endpoint
    ogCacheResetKey: process.env.NUXT_OG_CACHE_RESET_KEY || '',
    emailFrom: process.env.EMAIL_FROM || '',
    domainSetupDomain: '',
    domainSetupNameservers: '',
    ai: {
      defaultProvider: process.env.NUXT_AI_DEFAULT_AI_PROVIDER === 'openrouter' ? 'openrouter' : 'cloudflare',
      openrouterKey: process.env.NUXT_AI_OPENROUTER_KEY || '',
      openrouterBaseUrl: process.env.NUXT_AI_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
    },

    // Public keys (exposed to client-side)
    public: {
      passwordRecoveryOrigin: '',
      authUrl: process.env.NUXT_AUTH_ORIGIN || 'http://localhost:3000',
      // Injected at build time; used in UI (About, header, footer)
      appVersion: computeVersion(),
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'http://localhost:3000',
      // Bump to invalidate all previously rendered OG images
      ogStyleVersion: process.env.NUXT_PUBLIC_OG_STYLE_VERSION || '1',
      features: {
        aiWriter: process.env.NUXT_PUBLIC_FEATURE_AI_WRITER === 'true'
      }
    }
  },
  
  unocss: {
    preflight: false,
    autoImport: false,
    safelist: TAG_ICON_OPTIONS.map(option => option.value),
    icons: {
      scale: 1.0,
      extraProperties: {
        "display": "inline-block",
        "vertical-align": "middle",
      },
    },
    theme: {
      colors: {
        primary: {
          DEFAULT: '#145DFC',
          50: '#F2F6FF',
          100: '#E6EEFF',
          200: '#CFE0FF',
          300: '#A3C5FF',
          400: '#5F96FF',
          500: '#145DFC',
          600: '#1148B0',
          700: '#0C3790',
          800: '#082569',
          900: '#04163A',
        },
        // Colors used by generated "wrapper-43" utilities (checkbox shortcuts)
        'wrapper-43': {
          50: '#eff6ff',
          200: '#bfdbfe',
          500: '#3b82f6',
          600: '#2563eb',
          800: '#1e3a8a',
          900: '#172554',
        },
      },
    },
  },
  una: {
    prefix: "N",
    themeable: true,
  },
  colorMode: {
    classSuffix: '',
    preference: 'light',
    fallback: 'light',
  },
})

function computeVersion(): string {
  // Prefer latest git tag like v1.2.3; fallback to package.json version
  try {
    const tag = execSync("git describe --tags --match 'v[0-9]*.[0-9]*.[0-9]*' --abbrev=0", {
      stdio: ['ignore', 'pipe', 'ignore']
    }).toString().trim()
    return tag.replace(/^v/, '')
  } catch {}

  try {
    const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8') as unknown as string)
    return pkg.version || '0.0.0'
  } catch {}

  return '0.0.0'
}
