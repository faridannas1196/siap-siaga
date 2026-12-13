const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret) {
  throw new Error('JWT_SECRET wajib diatur pada environment backend.');
}

module.exports = jwtSecret;
