import { connectDbOnce } from './config/db.js';

// Wraps the Express app as a Vercel function handler (see api/index.js). The database
// connection opens on the first request and is reused while the function stays warm.
export function createServerlessHandler({ app, mongoUri }) {
  return async function handler(req, res) {
    try {
      await connectDbOnce(mongoUri);
    } catch (err) {
      // Log the real cause for the Vercel logs; never send it to the client.
      console.error('Database connection failed:', err);
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: { message: 'Service unavailable' } }));
      return;
    }
    return app(req, res);
  };
}
