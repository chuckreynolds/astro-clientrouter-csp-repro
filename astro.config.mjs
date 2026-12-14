import { defineConfig } from 'astro/config';

// ASTRO_CSP=strict-dynamic builds with Astro's own security.csp and strict-dynamic,
// the setup Astro's docs suggest for scripts injected at runtime.
export default defineConfig(
  process.env.ASTRO_CSP === 'strict-dynamic'
    ? { security: { csp: { scriptDirective: { strictDynamic: true } } } }
    : {},
);
