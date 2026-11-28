# Repository Guidelines

## Project Structure

- `server.js` starts Express, serves `public/`, mounts the four routers under `/api`, and handles the printable invoice at `/orders/:id/invoice`.
- `routes/` contains the product, order, customer, and report handlers. Put reusable business logic in `lib/`, which handles pricing, GST, coupons, inventory, Khata, invoices, and reporting.
- `public/index.html`, `public/js/app.js`, and `public/css/style.css` make up the browser UI. See `docs/architecture.svg` for the checkout and invoice flow.
- `config.js` holds app settings. Use `lib/store.js` to read and write `data/db.json`, the tracked JSON database that the app updates at runtime.

## Development Commands

- `npm install` installs dependencies from the repository root.
- `npm start` runs the app at `http://localhost:3000`. Use `PORT=3001 npm start` to change the port. Express serves the browser files directly.
- `node --check routes/orders.js` checks JavaScript syntax. Substitute the path of each changed JavaScript file.

## Coding Style

Use two-space indentation, single quotes, and semicolons in JavaScript. Follow the surrounding CommonJS and function syntax (`require`, `exports`, and `function`). Use camelCase for functions and variables and lowercase filenames such as `lib/invoice.js`. Match the surrounding formatting. The project has no configured linter or formatter.

## Testing

`npm test` is a placeholder that exits with status 1. The repository has no automated suite or coverage threshold. Smoke-test the affected workflow in a disposable checkout because placing or cancelling an order writes to `data/db.json`. For checkout and invoice changes, place an order with a coupon and mixed GST rates, open its invoice, and check the GST reconciliation report. Record the inputs and results.

## Commits and Pull Requests

Use short, lowercase, descriptive subjects, following examples such as `invoice page for accountant`. In the pull request, summarize the behavior change and verification steps, link the issue if one exists, and include screenshots for visible UI changes. Keep local test orders out of the diff.
