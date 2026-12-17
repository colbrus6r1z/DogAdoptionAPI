require('dotenv').config();

const express = require('express');
const path = require('path');
const { connectDatabase } = require('./db');
const authRoutes = require('./routes/authRoutes');
const dogRoutes = require('./routes/dogRoutes');
const { createRateLimiter } = require('./middlewares/rateLimitMiddleware');

const app = express();

app.use(express.json());
app.use(createRateLimiter({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX) || 100,
}));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/api/users', authRoutes);
app.use('/api/dogs', dogRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((error, req, res, next) => {
  if (error instanceof SyntaxError && 'body' in error) {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }
  console.error(error);
  return res.status(500).json({ error: 'Internal server error' });
});

async function startServer() {
  await connectDatabase();
  const port = process.env.PORT || 3000;
  return app.listen(port, () => {
    console.log(`Dog Adoption API listening on port ${port}`);
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });
}

module.exports = app;