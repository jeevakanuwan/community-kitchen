import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import jwt from 'jsonwebtoken';
import { readJson, writeJson } from './storage.js';

const usersFile = 'users.json';

export async function loadUsers() {
  return readJson(usersFile, []);
}

async function saveUsers(users) {
  await writeJson(usersFile, users);
}

function findUserByGoogleId(users, googleId) {
  return users.find((user) => user.googleId === googleId);
}

function findUserByEmail(users, email) {
  return users.find((user) => user.email === email);
}

export function configurePassport() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL } = process.env;

  if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET && GOOGLE_CALLBACK_URL) {
    passport.use(
      new GoogleStrategy(
        {
          clientID: GOOGLE_CLIENT_ID,
          clientSecret: GOOGLE_CLIENT_SECRET,
          callbackURL: GOOGLE_CALLBACK_URL
        },
        async (_accessToken, _refreshToken, profile, done) => {
          try {
            const users = await loadUsers();
            const email = profile.emails?.[0]?.value;
            let user = findUserByGoogleId(users, profile.id) || (email && findUserByEmail(users, email));

            if (!user) {
              user = {
                id: String(users.length + 1),
                googleId: profile.id,
                email,
                name: profile.displayName,
                role: 'viewer'
              };
              users.push(user);
              await saveUsers(users);
            } else if (!user.googleId) {
              user.googleId = profile.id;
              await saveUsers(users);
            }

            return done(null, user);
          } catch (error) {
            return done(error);
          }
        }
      )
    );
  }
}

export function generateToken(user) {
  const secret = process.env.JWT_SECRET || 'dev-secret';
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      email: user.email,
      name: user.name
    },
    secret,
    { expiresIn: '8h' }
  );
}

export function authenticateJwt(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'Missing Authorization header' });
  }

  const token = authHeader.replace('Bearer ', '');
  const secret = process.env.JWT_SECRET || 'dev-secret';
  try {
    const payload = jwt.verify(token, secret);
    req.user = payload;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    return next();
  };
}

export async function seedAdminUser() {
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail) return;
  const users = await loadUsers();
  const existing = findUserByEmail(users, adminEmail);
  if (existing) return;
  users.push({
    id: String(users.length + 1),
    email: adminEmail,
    name: 'Administrator',
    role: 'admin'
  });
  await saveUsers(users);
}

export async function devLogin(email) {
  if (!email) return null;
  const users = await loadUsers();
  let user = findUserByEmail(users, email);
  if (!user) {
    user = {
      id: String(users.length + 1),
      email,
      name: email.split('@')[0],
      role: 'viewer'
    };
    users.push(user);
    await saveUsers(users);
  }
  return user;
}
