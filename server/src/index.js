import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import passport from 'passport';
import dotenv from 'dotenv';
import {
  authenticateJwt,
  configurePassport,
  devLogin,
  generateToken,
  loadUsers,
  requireRole,
  seedAdminUser
} from './auth.js';
import { nextId, readJson, writeJson } from './storage.js';

dotenv.config();
configurePassport();

const app = express();
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));
app.use(passport.initialize());

const PORT = process.env.PORT || 4000;
const inventoryFile = 'inventory.json';

seedAdminUser();

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/auth/google', (req, res, next) => {
  if (!process.env.GOOGLE_CLIENT_ID) {
    return res.status(500).json({ error: 'Google SSO is not configured' });
  }
  passport.authenticate('google', { scope: ['profile', 'email'], state: req.query.redirect || '/' })(req, res, next);
});

app.get(
  '/auth/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: '/auth/failure' }),
  async (req, res) => {
    const token = generateToken(req.user);
    const redirectTarget = req.query.state || '/';
    res.redirect(`${process.env.AUTH_REDIRECT_BASE || 'http://localhost:5173'}${redirectTarget}?token=${token}`);
  }
);

app.get('/auth/failure', (_req, res) => {
  res.status(401).json({ error: 'Authentication failed' });
});

app.post('/auth/dev-login', async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({ error: 'Disabled in production' });
  }
  const { email } = req.body;
  const user = await devLogin(email);
  if (!user) {
    return res.status(400).json({ error: 'Email is required' });
  }
  const token = generateToken(user);
  res.json({ token, user });
});

app.get('/api/me', authenticateJwt, async (req, res) => {
  const users = await loadUsers();
  const user = users.find((u) => String(u.id) === req.user.sub);
  res.json({ user });
});

app.get('/api/dashboard', async (_req, res) => {
  const items = await readJson(inventoryFile, []);
  const totalItems = items.length;
  const lowStock = items.filter((item) => item.minQuantity != null && item.quantity <= item.minQuantity);
  const categories = items.reduce((map, item) => {
    const key = item.category || 'uncategorized';
    map[key] = (map[key] || 0) + 1;
    return map;
  }, {});
  res.json({
    totalItems,
    lowStock,
    categories
  });
});

app.get('/api/inventory', async (_req, res) => {
  const items = await readJson(inventoryFile, []);
  res.json(items);
});

app.post('/api/inventory', authenticateJwt, requireRole('staff', 'admin'), async (req, res) => {
  const { name, quantity, unit, minQuantity, category, notes } = req.body;
  const items = await readJson(inventoryFile, []);
  const newItem = {
    id: nextId(items),
    name,
    quantity: Number(quantity) || 0,
    unit: unit || 'units',
    minQuantity: minQuantity != null ? Number(minQuantity) : null,
    category: category || 'uncategorized',
    notes: notes || '',
    updatedBy: req.user.email,
    updatedAt: new Date().toISOString()
  };
  items.push(newItem);
  await writeJson(inventoryFile, items);
  res.status(201).json(newItem);
});

app.put('/api/inventory/:id', authenticateJwt, requireRole('staff', 'admin'), async (req, res) => {
  const items = await readJson(inventoryFile, []);
  const index = items.findIndex((item) => String(item.id) === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Item not found' });
  }
  const updated = {
    ...items[index],
    ...req.body,
    quantity: req.body.quantity != null ? Number(req.body.quantity) : items[index].quantity,
    minQuantity: req.body.minQuantity != null ? Number(req.body.minQuantity) : items[index].minQuantity,
    updatedBy: req.user.email,
    updatedAt: new Date().toISOString()
  };
  items[index] = updated;
  await writeJson(inventoryFile, items);
  res.json(updated);
});

app.delete('/api/inventory/:id', authenticateJwt, requireRole('admin'), async (req, res) => {
  const items = await readJson(inventoryFile, []);
  const nextItems = items.filter((item) => String(item.id) !== req.params.id);
  if (nextItems.length === items.length) {
    return res.status(404).json({ error: 'Item not found' });
  }
  await writeJson(inventoryFile, nextItems);
  res.status(204).send();
});

app.get('/api/users', authenticateJwt, requireRole('admin'), async (_req, res) => {
  const users = await loadUsers();
  res.json(users);
});

app.put('/api/users/:id', authenticateJwt, requireRole('admin'), async (req, res) => {
  const users = await loadUsers();
  const index = users.findIndex((u) => String(u.id) === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'User not found' });
  }
  users[index] = { ...users[index], ...req.body };
  await writeJson('users.json', users);
  res.json(users[index]);
});

app.listen(PORT, () => {
  const configStatus = process.env.GOOGLE_CLIENT_ID ? 'Google SSO ready' : 'Dev login only';
  // eslint-disable-next-line no-console
  console.log(`Server listening on port ${PORT} (${configStatus})`);
});
