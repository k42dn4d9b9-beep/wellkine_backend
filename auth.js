// middleware/auth.js
function adminAuth(req, res, next) {
  const header = req.headers['authorization'];
  if (!header?.startsWith('Basic ')) {
    res.set('WWW-Authenticate', 'Basic realm="Wellkine Admin"');
    return res.status(401).json({ error: 'Authentication required' });
  }
  const [user, pass] = Buffer.from(header.slice(6), 'base64').toString().split(':');
  if (user === process.env.ADMIN_USERNAME && pass === process.env.ADMIN_PASSWORD) return next();
  res.set('WWW-Authenticate', 'Basic realm="Wellkine Admin"');
  return res.status(401).json({ error: 'Invalid credentials' });
}
module.exports = adminAuth;
