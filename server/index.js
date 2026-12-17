import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";
import express from "express";
import multer from "multer";
import { db, getCatalog } from "./database.js";

const app = express();
const port = Number(process.env.PORT || 3001);
const username = process.env.ADMIN_USERNAME;
const password = process.env.ADMIN_PASSWORD;
const sessionSecret = process.env.SESSION_SECRET;
const uploadDirectory = path.resolve(process.env.UPLOAD_DIR || "./uploads");
const isProduction = process.env.NODE_ENV === "production";

if (!username || !password || password.length < 12 || !sessionSecret || sessionSecret.length < 32) {
  throw new Error("Set ADMIN_USERNAME, an ADMIN_PASSWORD of at least 12 characters, and a SESSION_SECRET of at least 32 characters.");
}

fs.mkdirSync(uploadDirectory, { recursive: true });
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use("/uploads", express.static(uploadDirectory, { fallthrough: false, maxAge: "1d" }));

const cookieName = "gift_nest_admin";
const constantTimeEqual = (left, right) => {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

function createSession(user) {
  const expiresAt = Date.now() + 8 * 60 * 60 * 1000;
  const body = `${user}|${expiresAt}`;
  const signature = crypto.createHmac("sha256", sessionSecret).update(body).digest("base64url");
  return `${Buffer.from(body).toString("base64url")}.${signature}`;
}

function isAuthenticated(req) {
  const [encoded, signature, extra] = (req.cookies[cookieName] || "").split(".");
  if (!encoded || !signature || extra) return false;
  let body;
  try {
    body = Buffer.from(encoded, "base64url").toString("utf8");
  } catch {
    return false;
  }
  const expected = crypto.createHmac("sha256", sessionSecret).update(body).digest("base64url");
  const [user, expiry] = body.split("|");
  return constantTimeEqual(signature, expected) && user === username && Number(expiry) > Date.now();
}

function requireAdmin(req, res, next) {
  if (!isAuthenticated(req)) return res.status(401).json({ error: "Please sign in as an administrator." });
  next();
}

function cleanText(value, label, maxLength) {
  if (typeof value !== "string") throw new Error(`${label} is required.`);
  const text = value.trim();
  if (!text || text.length > maxLength) throw new Error(`${label} must be between 1 and ${maxLength} characters.`);
  return text;
}

function parsePrice(value) {
  if (value === undefined || value === null || (typeof value === "string" && !value.trim())) {
    throw new Error("Price is required.");
  }
  const price = Number(value);
  if (!Number.isFinite(price) || price < 0 || price > 1000000) {
    throw new Error("Price must be a number between 0 and 1,000,000.");
  }
  return price;
}

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDirectory),
  filename: (_req, file, callback) => {
    const extension = file.mimetype === "image/jpeg" ? ".jpg"
      : file.mimetype === "image/png" ? ".png"
        : file.mimetype === "image/webp" ? ".webp" : ".gif";
    callback(null, `${crypto.randomUUID()}${extension}`);
  }
});

const uploadImage = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.mimetype)) {
      const error = new Error("Choose a JPG, PNG, WEBP, or GIF image.");
      error.status = 400;
      return callback(error);
    }
    callback(null, true);
  }
});

function validateImageContent(req, res, next) {
  if (!req.file) return next();
  try {
    const descriptor = fs.openSync(req.file.path, "r");
    const header = Buffer.alloc(12);
    let bytesRead;
    try {
      bytesRead = fs.readSync(descriptor, header, 0, header.length, 0);
    } finally {
      fs.closeSync(descriptor);
    }

    const bytes = header.subarray(0, bytesRead);
    const valid = req.file.mimetype === "image/jpeg"
      ? bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
      : req.file.mimetype === "image/png"
        ? bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
        : req.file.mimetype === "image/gif"
          ? bytes.length >= 6 && ["GIF87a", "GIF89a"].includes(bytes.subarray(0, 6).toString("ascii"))
          : bytes.length >= 12 && bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";

    if (!valid) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: "The image contents do not match the selected file type." });
    }
    next();
  } catch (error) {
    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    next(error);
  }
}

function removeUploadedImage(imageUrl) {
  if (!imageUrl.startsWith("/uploads/")) return;
  const filePath = path.resolve(uploadDirectory, path.basename(imageUrl));
  if (path.dirname(filePath) === uploadDirectory && fs.existsSync(filePath)) fs.unlinkSync(filePath);
}

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.get("/api/categories", (_req, res) => res.json(getCatalog()));
app.get("/api/admin/session", (req, res) => res.json({ authenticated: isAuthenticated(req) }));

app.post("/api/admin/login", (req, res) => {
  const submittedUsername = typeof req.body?.username === "string" ? req.body.username : "";
  const submittedPassword = typeof req.body?.password === "string" ? req.body.password : "";
  if (!constantTimeEqual(submittedUsername, username) || !constantTimeEqual(submittedPassword, password)) {
    return res.status(401).json({ error: "That username or password doesn't look right." });
  }
  res.cookie(cookieName, createSession(username), {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    maxAge: 8 * 60 * 60 * 1000,
    path: "/"
  });
  res.json({ authenticated: true });
});

app.post("/api/admin/logout", (_req, res) => {
  res.clearCookie(cookieName, { httpOnly: true, secure: isProduction, sameSite: "strict", path: "/" });
  res.json({ authenticated: false });
});

app.post("/api/categories", requireAdmin, (req, res) => {
  try {
    const name = cleanText(req.body?.name, "Category name", 60);
    const description = typeof req.body?.description === "string" ? req.body.description.trim().slice(0, 180) : "";
    const result = db.prepare("INSERT INTO categories (name, description) VALUES (?, ?)").run(name, description);
    res.status(201).json(getCatalog().find((item) => item.id === Number(result.lastInsertRowid)));
  } catch (error) {
    const conflict = error.code === "SQLITE_CONSTRAINT_UNIQUE";
    if (conflict) return res.status(409).json({ error: "A category with that name already exists." });
    if (!error.code) return res.status(400).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: "We couldn't save that category. Please try again." });
  }
});

app.put("/api/categories/:id", requireAdmin, (req, res) => {
  try {
    const name = cleanText(req.body?.name, "Category name", 60);
    const description = typeof req.body?.description === "string" ? req.body.description.trim().slice(0, 180) : "";
    const result = db.prepare("UPDATE categories SET name = ?, description = ? WHERE id = ?").run(name, description, req.params.id);
    if (!result.changes) return res.status(404).json({ error: "That category could not be found." });
    res.json(getCatalog().find((item) => item.id === Number(req.params.id)));
  } catch (error) {
    const conflict = error.code === "SQLITE_CONSTRAINT_UNIQUE";
    if (conflict) return res.status(409).json({ error: "A category with that name already exists." });
    if (!error.code) return res.status(400).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: "We couldn't update that category. Please try again." });
  }
});

app.delete("/api/categories/:id", requireAdmin, (req, res) => {
  const category = db.prepare("SELECT id FROM categories WHERE id = ?").get(req.params.id);
  if (!category) return res.status(404).json({ error: "That category could not be found." });
  const images = db.prepare("SELECT image_url FROM gifts WHERE category_id = ?").all(req.params.id);
  db.prepare("DELETE FROM categories WHERE id = ?").run(req.params.id);
  for (const image of images) removeUploadedImage(image.image_url);
  res.status(204).end();
});

app.post("/api/categories/:id/gifts", requireAdmin, uploadImage.single("image"), validateImageContent, (req, res) => {
  try {
    if (!db.prepare("SELECT id FROM categories WHERE id = ?").get(req.params.id)) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: "That category could not be found." });
    }
    const name = cleanText(req.body?.name, "Gift name", 80);
    const description = cleanText(req.body?.description, "Description", 300);
    const price = parsePrice(req.body?.price);
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : cleanText(req.body?.image_url, "Image URL", 500);
    const result = db.prepare(
      "INSERT INTO gifts (category_id, name, description, price, image_url) VALUES (?, ?, ?, ?, ?)"
    ).run(req.params.id, name, description, price, imageUrl);
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  } catch (error) {
    if (req.file) fs.unlinkSync(req.file.path);
    if (!error.code) return res.status(400).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: "We couldn't save that gift. Please try again." });
  }
});

app.put("/api/gifts/:id", requireAdmin, uploadImage.single("image"), validateImageContent, (req, res) => {
  try {
    const gift = db.prepare("SELECT image_url FROM gifts WHERE id = ?").get(req.params.id);
    if (!gift) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: "That gift could not be found." });
    }
    const name = cleanText(req.body?.name, "Gift name", 80);
    const description = cleanText(req.body?.description, "Description", 300);
    const price = parsePrice(req.body?.price);
    const removeImage = req.body?.remove_image === "true";
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : removeImage ? "" : gift.image_url;
    db.prepare("UPDATE gifts SET name = ?, description = ?, price = ?, image_url = ? WHERE id = ?")
      .run(name, description, price, imageUrl, req.params.id);
    if (req.file || removeImage) removeUploadedImage(gift.image_url);
    res.json({ id: Number(req.params.id) });
  } catch (error) {
    if (req.file) fs.unlinkSync(req.file.path);
    if (!error.code) return res.status(400).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: "We couldn't update that gift. Please try again." });
  }
});

app.delete("/api/gifts/:id", requireAdmin, (req, res) => {
  const gift = db.prepare("SELECT image_url FROM gifts WHERE id = ?").get(req.params.id);
  if (!gift) return res.status(404).json({ error: "That gift could not be found." });
  db.prepare("DELETE FROM gifts WHERE id = ?").run(req.params.id);
  removeUploadedImage(gift.image_url);
  res.status(204).end();
});

app.use((error, _req, res, _next) => {
  const status = error instanceof multer.MulterError ? 400 : Number(error.status || error.statusCode || 500);
  if (status >= 500) console.error(error);
  res.status(status).json({ error: status >= 500 ? "Something went wrong. Please try again." : error.message });
});

if (isProduction) {
  const clientDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
  app.use(express.static(clientDirectory));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(clientDirectory, "index.html"));
  });
}

app.listen(port, "0.0.0.0", () => {
  console.log(`The Gift Nest API is ready on http://localhost:${port}`);
});

process.on("SIGINT", () => {
  db.close();
  process.exit(0);
});
