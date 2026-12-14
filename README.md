# ClientRouter: the inline-module wait script is blocked by a CSP without `data:`

Minimal reproduction for Astro 7.5.1 (the code is the same on `main`).

After a client-side navigation, `<ClientRouter />` runs the new page's scripts. When the last new module script is inline, the router appends `<script type="module" src="data:application/javascript,">` so it can wait for the inline module scripts before firing `astro:page-load` (added in withastro/astro#13380 for withastro/astro#12858). A Content-Security-Policy whose `script-src` does not list `data:` blocks that script:

- every browser reports a `script-src-elem` violation for `data`
- in Firefox, `astro:page-load` then fires before the page's inline module script has run, which is the bug withastro/astro#13380 fixed

## Run it

```sh
npm install
npx playwright install chromium firefox webkit
npm run build
npm run matrix                  # every policy, browser and page once
CSP=header node repeat.mjs      # 20 navigations per browser, counts the out-of-order runs
```

`serve.mjs` serves `dist/` with `script-src 'self'` plus a hash for every inline script. `CSP=header` sends it as a header, `CSP=meta` as a `<meta http-equiv>` tag, `CSP=header-data` adds `data:`, and `CSP=none` sends no policy.

Pages:

- `/fast/`: an inline module script
- `/slow/`: an inline module script with a top-level `await`
- `/none/`: no inline module script

Each page logs the order of the inline module script and `astro:page-load`, and every `securitypolicyviolation` event.

## Results, Astro 7.5.1

| Policy | Violation | `/fast/`: `astro:page-load` before the inline module |
|---|---|---|
| none | none | 0/20 in Chromium, Firefox and WebKit |
| `script-src 'self'` + hashes, header or meta | `data`, every browser, only on pages with an inline module script | Firefox 20/20; Chromium and WebKit 0/20 |
| the same plus `data:` | none | 0/20 |

`/slow/` fires `astro:page-load` before its top-level `await` resolves under every policy, including none: the wait covers module evaluation up to the first `await`, not a pending top-level `await`. That is separate from this issue.

Astro's own `security.csp` with `scriptDirective.strictDynamic` is not affected: under `strict-dynamic` a script the router creates is allowed whatever its URL.
