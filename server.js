const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const ejs = require('ejs');
const db = require('./lib/db');
const helpers = require('./lib/helpers');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

app.use(express.urlencoded({ extended: false }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'hiswana-migas-local-secret',
  resave: false,
  saveUninitialized: false,
}));

for (const dir of ['css', 'js', 'images', 'fonts']) {
  app.use('/' + dir, express.static(path.join(__dirname, dir)));
}

const pages = {
  home: require('./pages/home'),
  pasokan: require('./pages/pasokan'),
  persediaan: require('./pages/persediaan'),
  kabupaten: require('./pages/kabupaten'),
  perhitungan: require('./pages/perhitungan'),
  exponen: require('./pages/exponen'),
  fuzzy: require('./pages/fuzzy'),
  hasilexponen: require('./pages/hasilexponen'),
  hasilfuzzy: require('./pages/hasilfuzzy'),
  grafikhasil: require('./pages/grafikhasil'),
};

function renderAdmin(res, page) {
  return (templateName, locals = {}) => {
    const tplPath = path.join(__dirname, 'views', 'pages', templateName + '.ejs');
    let body = ejs.render(fs.readFileSync(tplPath, 'utf8'), { ...helpers, ...locals }, { filename: tplPath });
    if (templateName === 'exponen' || templateName === 'fuzzy') {
      const tabsPath = path.join(__dirname, 'views', 'pages', 'perhitungan.ejs');
      body = ejs.render(fs.readFileSync(tabsPath, 'utf8'), { ...helpers, tab: templateName, content: body }, { filename: tabsPath });
    }
    res.render('admin', {
      page,
      body,
      dateText: helpers.formatDate(new Date()),
      chart: locals.chart || null,
      flash: res.locals.flash || null,
    });
  };
}

function tryLogin(req, res) {
  const username = String(req.body.input_username || '').trim();
  const password = String(req.body.input_password || '').trim();
  const row = db.prepare('SELECT id_admin, username, password FROM admin WHERE username = ? LIMIT 1').get(username);
  let ok = false;

  if (row) {
    const stored = row.password;
    const isBcrypt = typeof stored === 'string' && /^\$2[aby]\$/.test(stored);
    if (isBcrypt) {
      const normalized = stored.startsWith('$2y$') ? '$2a$' + stored.slice(4) : stored;
      if (bcrypt.compareSync(password, normalized)) ok = true;
      if (ok && bcrypt.getRounds(normalized) !== 10) {
        const newHash = bcrypt.hashSync(password, 10);
        db.prepare('UPDATE admin SET password = ? WHERE id_admin = ?').run(newHash, row.id_admin);
      }
    } else if (typeof stored === 'string' && stored === password) {
      ok = true;
      const newHash = bcrypt.hashSync(password, 10);
      db.prepare('UPDATE admin SET password = ? WHERE id_admin = ?').run(newHash, row.id_admin);
    }
  }

  if (ok) {
    return req.session.regenerate((err) => {
      if (err) return res.status(500).send('Gagal membuat sesi');
      req.session.login = 'admin';
      req.session.id_admin = row.id_admin;
      res.redirect('/');
    });
  }
  res.render('login', { error: 'Username dan password tidak cocok', username });
}

app.all('/', (req, res, next) => {
  try {
    if (!(req.session && req.session.login && req.session.id_admin)) {
      if (req.method === 'POST' && Object.prototype.hasOwnProperty.call(req.body, 'input_submit')) return tryLogin(req, res);
      return res.render('login', { error: null });
    }

    const page = helpers.getPage(req);
    if (page === 'logout') {
      return req.session.destroy(() => res.redirect('/'));
    }

    res.locals.flash = req.session.flash || null;
    delete req.session.flash;

    const handler = pages[page] || pages.home;
    handler(req, res, renderAdmin(res, page));
  } catch (err) {
    next(err);
  }
});

app.use((err, req, res, next) => {
  console.error(err);
  if (!(req.session && req.session.login)) return res.status(500).send('Terjadi kesalahan pada server');
  res.status(500).render('admin', {
    page: '',
    body: '<header class="judul"><h1>Halaman gagal dimuat</h1></header><a class="tombol" href="/">Kembali ke Beranda</a>',
    dateText: helpers.formatDate(new Date()),
    chart: null,
    flash: { type: 'danger', message: 'Gagal memuat halaman: terjadi kesalahan pada server. Coba lagi sebentar lagi.' },
  });
});

app.listen(PORT, () => {
  console.log(`Hiswana Migas berjalan di http://localhost:${PORT}`);
});
