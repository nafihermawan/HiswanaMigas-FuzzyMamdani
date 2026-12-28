module.exports = function perhitungan(req, res, render) {
  const tab = req.query.tab === 'fuzzy' ? 'fuzzy' : 'exponen';
  const handler = require(tab === 'fuzzy' ? './fuzzy' : './exponen');
  return handler(req, res, render);
};
