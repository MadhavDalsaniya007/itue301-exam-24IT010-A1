const NodeCache = require('node-cache');

const DOCTORS_CACHE_KEY = 'doctors:all';

// 60-second TTL for frequently read doctor catalog
const cache = new NodeCache({ stdTTL: 60, checkperiod: 120 });

module.exports = {
  cache,
  DOCTORS_CACHE_KEY,
};
