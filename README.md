# Campus Storefront Engine

A mobile-first, zero-build white-label storefront for Nigerian campus and local vendors. Customers browse products and place orders through WhatsApp.

## Stack

- One `index.html` file
- Tailwind CSS CDN
- Vanilla JavaScript
- No bundler, backend, database, or package installation
- Deployable as a static site on Vercel

## Architecture

`SITE_CONFIG` is the single client-editable data source. The frontend renderer reads it and builds the storefront UI. Keep the configuration property names stable; change values and product entries per client. You can redesign the HTML/CSS/renderer independently as long as the renderer continues to support the same configuration contract.

## Configure a client

Open `basic/index.html` and edit only the `SITE_CONFIG` object near the top of the script.

- `brand`: business name, initials, tagline, logo URL, Instagram handle.
- `theme`: primary/secondary/accent/background colours, fonts, weights, corner radius.
- `store`: hero product/banner image, opening schedule, location, payment note, WhatsApp number, currency.
- `catalog`: category tabs, catalogue heading, sold-out visibility, products.
- `ordering`: quantity selector, maximum quantity, order message options.

WhatsApp number format: country code plus number, digits only. Example format: `2348012345678`. Replace the demo number before publishing.\n\n### Hero image and automatic opening status\n\n- Set `store.heroImageUrl` to a public HTTPS image URL. Leave it empty to use the brand-colour gradient without a photo.\n- Set `store.openingHours.open` and `close` in 24-hour `HH:MM` format (for example `08:00` and `22:00`).\n- Set `store.openingHours.days` using JavaScript weekday numbers: Sunday `0`, Monday `1`, ... Saturday `6`.\n- Set `store.openingHours.timezone`, normally `Africa/Lagos` for Nigerian vendors.\n- The storefront calculates `Open now` or `Closed` from the schedule and refreshes the status every minute. The visible hours are generated from the same schedule, so there is no separate status label to keep updating.

### Product shape

```js
{
  id: "product-id",
  name: "Product name",
  category: "Category",
  desc: "Short description",
  price: 1500,
  available: true,
  imageUrl: "https://example.com/product.jpg"
}
```

Set `imageUrl` to an empty string to use the built-in image fallback. Set `available: false` to show a Sold Out badge and disable ordering.

## Deploy to Vercel

1. Create a separate GitHub repository for each client deployment, or use a separate branch/project workflow that preserves each client's configuration.
2. Upload the configured `basic/index.html` to the `basic/` directory. The repository root now serves the Campus Storefront marketing homepage.
3. Import the repository into Vercel.
4. Use the static-site defaults: no build command and no output directory override needed.
5. Deploy and test the WhatsApp links on a phone.

## Important

- Tailwind CDN and Google Fonts require an internet connection to load.
- Product images should use public HTTPS image URLs.
- This template does not process payments. It sends order details to WhatsApp for the vendor to confirm.
- The sample brand and product data are demo content. Replace them before using the site for a real vendor.


## Shared catalogue, Premium storefront and admin

The Basic storefront (`/basic/`) remains independent and continues to use its own hardcoded `SITE_CONFIG` in `basic/index.html`. The repository root (`/`) serves the Campus Storefront marketing homepage. The Premium storefront (`/premium/`) has its own catalogue and store configuration in `data/store.json`; Premium admin edits only that Premium data.

### Premium routes

- `/premium/` — premium customer storefront.
- `/premium/admin/` — password-protected catalogue and store settings.
- `/premium/product/:id` — product-specific share URL with server-rendered Open Graph and Twitter metadata. When opened in a browser, it redirects into Premium, selects the product category, and scrolls to the product card.
- `/sitemap.xml` — sitemap generated from the current catalogue.

### Required Vercel environment variables

Configure these in the Vercel project settings before deploying the new branch:

- `ADMIN_PASSWORD`: a strong, unique admin password. Do not put it in source code or share it in chat.
- `SESSION_SECRET`: a long random secret (at least 32 characters) used to sign the HttpOnly admin session cookie.
- `GITHUB_TOKEN`: a fine-grained GitHub token with Contents read/write access to this repository. The admin uses it server-side to persist catalogue edits to GitHub.
- `GITHUB_REPOSITORY`: optional; defaults to `examforge99/campus-storefront-engine`.
- `GITHUB_BRANCH`: optional; defaults to `main`. Keep this set to the deployed production branch after merging.

The public catalogue endpoint and product preview endpoints read `data/store.json` from the configured branch. Admin edits commit updates to that JSON file. Never expose `GITHUB_TOKEN`, `ADMIN_PASSWORD`, or `SESSION_SECRET` in frontend code.


### Premium admin capabilities

- Sign in at `/premium/admin/` using the server-configured admin password.
- Manage Premium-only business details, WhatsApp contact, location, payment note, social link, opening hours, and automatic/manual store availability.
- Create, rename, and remove categories. Categories with products cannot be deleted until those products are moved or removed.
- Add, edit, remove, and share products. Product image uploads accept JPG, PNG, WEBP, and GIF up to 3 MB; uploaded files are committed under `assets/uploads/`.
- Store and catalogue edits are committed to `data/store.json`. Image uploads are committed as separate files in the repository.

The Basic storefront at `/basic/` remains independent. Premium manual availability overrides the automatic opening-hours calculation; set it back to **Automatic from opening hours** to resume schedule-based status.

### Deployment note

The admin cannot save persistent changes until the three required secrets are configured in Vercel. Deploy the branch after reviewing/merging the pull request, configure the environment variables, then test sign-in, product edits, and shared product links on WhatsApp and other social platforms.
