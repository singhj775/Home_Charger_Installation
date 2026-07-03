const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth',     require('./routes/auth'));
app.use('/api/dealers',  require('./routes/dealers'));
app.use('/api/vehicles', require('./routes/vehicles'));
app.use('/api/orders',   require('./routes/orders'));
app.use('/api/reports',  require('./routes/reports'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log(`HOME CHARGER INSTALLATION PORTAL running on http://localhost:${PORT}`));
