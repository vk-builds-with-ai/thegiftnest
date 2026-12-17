# The Gift Nest

A responsive gift builder for meaningful occasions. Customers can browse a collection, choose multiple gifts and quantities, review the total, and create a PDF gift summary to share. An authenticated admin area manages categories, gifts, prices, descriptions, and images.

## Stack and data flow

- **React + Vite** render the storefront, review flow, PDF sharing, and admin interface.
- **Express** validates requests, authenticates the admin, and exposes the catalog API.
- **SQLite** persists category and gift data in `data/the-gift-nest.sqlite`.
- **Local server storage** keeps uploaded images in `uploads/`; the database stores only their URL.
- Admin sign-in uses an eight-hour, signed, HTTP-only cookie. Credentials and its signing secret stay on the server in environment variables.
- The PDF is created in the browser. Where file sharing is supported, the browser share sheet offers the PDF; otherwise the PDF is downloaded and WhatsApp opens with a note asking the user to attach it. Nothing is reported as sent automatically.

## Run locally

1. Install Node.js 20.19+ or 22.12+ and npm.
2. From this folder, install dependencies:

   ```powershell
   npm install
   ```

3. Create a local environment file and set private credentials:

   ```powershell
   Copy-Item .env.example .env
   ```

   Edit `.env` and set a unique `ADMIN_PASSWORD` and a random `SESSION_SECRET` of at least 32 characters. For example, generate a secret with:

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

   Keep `.env` private; it is excluded from version control.

4. Start the API and frontend:

   ```powershell
   npm run dev
   ```

5. Open **http://localhost:5173**. Sign in to the Admin area using the `ADMIN_USERNAME` and `ADMIN_PASSWORD` from `.env`.

The database and upload folders are created automatically. The five requested occasion collections and example gifts are seeded on the first server start when the catalog is empty.

## Production

Set the environment variables from `.env.example`, set `NODE_ENV=production`, and keep `DATABASE_FILE`, `UPLOAD_DIR`, and `SESSION_SECRET` in persistent, appropriately protected storage. Install dependencies, run `npm run build`, then `npm start`; Express serves the built app and API from `PORT` (default `3001`). Back up the SQLite file and uploaded images together. For multiple application instances or hosted deployments, replace local uploads with durable object storage and configure a shared persistent database/storage service.

Uploaded images must be JPG, PNG, WEBP, or GIF and no larger than 5 MB. Admin gift creation requires an image; replacing an image is optional when editing. Category names are unique. Prices are in USD.

## WhatsApp and PDF notes

The Web Share API is available only in supported browsers/secure contexts and may depend on the device’s installed share targets. If sharing is unavailable, the PDF downloads and WhatsApp opens with a prefilled message; the user must attach the downloaded PDF and complete sending themselves. On desktop, local development uses HTTP on `localhost`, which browsers treat as a secure context for sharing where supported.


Public endpoints

GET /api/health — Server health check
GET /api/categories — Retrieve catalog categories and gifts
GET /api/admin/session — Check whether an admin is logged in
POST /api/admin/login — Authenticate admin
POST /api/admin/logout — End admin session
GET /uploads/:filename — Retrieve uploaded images
Admin endpoints

Require an authenticated admin session:

POST /api/categories — Create category
PUT /api/categories/:id — Update category
DELETE /api/categories/:id — Delete category
POST /api/categories/:id/gifts — Add gift
PUT /api/gifts/:id — Update gift
DELETE /api/gifts/:id — Delete gift