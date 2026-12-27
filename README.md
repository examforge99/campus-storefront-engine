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

Open `index.html` and edit only the `SITE_CONFIG` object near the top of the script.

- `brand`: business name, initials, tagline, logo URL, Instagram handle.
- `theme`: primary/secondary/accent/background colours, fonts, weights, corner radius.
- `store`: opening status, hours, location, payment note, WhatsApp number, currency.
- `catalog`: category tabs, catalogue heading, sold-out visibility, products.
- `ordering`: quantity selector, maximum quantity, order message options.

WhatsApp number format: country code plus number, digits only. Example format: `2348012345678`. Replace the demo number before publishing.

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
2. Upload the configured `index.html` to the repository root.
3. Import the repository into Vercel.
4. Use the static-site defaults: no build command and no output directory override needed.
5. Deploy and test the WhatsApp links on a phone.

## Important

- Tailwind CDN and Google Fonts require an internet connection to load.
- Product images should use public HTTPS image URLs.
- This template does not process payments. It sends order details to WhatsApp for the vendor to confirm.
- The sample brand and product data are demo content. Replace them before using the site for a real vendor.
