const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const pool = require('./config/db');
const path = require('path');
const app = express();
app.set('trust proxy', 1);

app.use(express.static(path.join(__dirname, '../client/dist')));


app.use(helmet());
app.use(express.json({ limit: '50kb' }));

// Sessions live in MySQL; the browser only gets an HTTP-only cookie holding the session id.
app.use(session({
  name: 'cv.sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: new MySQLStore({}, pool),
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 7 * 24 * 3600 * 1000 },
}));

// CSRF defence: SameSite=Lax cookie + a custom header that other sites cannot send (we enable no CORS).
app.use((req, res, next) => {
  if (!['GET', 'HEAD'].includes(req.method) && req.get('X-Requested-With') !== 'campusverse')
    return res.status(403).json({ error: 'Blocked request' });
  next();
});

app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 30 }), require('./routes/auth'));
app.use('/api/posts', require('./routes/posts'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/friends', require('./routes/friends'));
app.use('/api/chats', require('./routes/chats'));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

app.use((err, req, res, next) => {
  console.error(err.message); // never log post authors or request bodies
  res.status(500).json({ error: 'Something went wrong' });
});
module.exports = app;