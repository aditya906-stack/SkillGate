const jwt = require('jsonwebtoken');
const User = require('../models/User');

module.exports = async function(req, res, next) {
  // Get token from header
  const token = req.header('x-auth-token');
  const secret = process.env.JWT_SECRET || 'development_jwt_secret';

  // Check if not token
  if (!token) {
    return res.status(401).json({ msg: 'No token, authorization denied' });
  }

  // Verify token
  try {
    const decoded = jwt.verify(token, secret);
    req.user = decoded.user;

    // Strict Ban Check
    const user = await User.findById(req.user.id).select('isBanned');
    if (!user) {
        return res.status(401).json({ msg: 'User not found' });
    }
    if (user.isBanned) {
        return res.status(403).json({ msg: 'Account is permanently banned.' });
    }

    next();
  } catch (err) {
    res.status(401).json({ msg: 'Token is not valid' });
  }
};
