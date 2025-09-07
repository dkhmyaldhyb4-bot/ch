const express = require('express');
const path = require('path');
const fs = require('fs');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'locations.json');

app.use(express.json());
app.use(express.static(__dirname)); // يخدم index.html

// تأكد وجود ملف البيانات
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, '[]', 'utf8');

app.post('/api/geo', async (req, res) => {
  try {
    const { latitude, longitude, accuracy, timestamp } = req.body;
    if (typeof latitude !== 'number' && typeof latitude !== 'string') {
      return res.status(400).json({ error: 'invalid coordinates' });
    }

    // استدعاء Nominatim reverse geocoding
    const nominatimUrl = `https://nominatim.openstreetmap.org/reverse`;
    const resp = await axios.get(nominatimUrl, {
      params: {
        format: 'jsonv2',
        lat: latitude,
        lon: longitude,
        addressdetails: 1
      },
      headers: {
        'User-Agent': 'MyLocationApp/1.0 (+your-email@example.com)'
      },
      timeout: 10000
    });

    const address = resp.data.address || {};
    const entry = {
      latitude: Number(latitude),
      longitude: Number(longitude),
      accuracy: accuracy || null,
      timestamp: timestamp || new Date().toISOString(),
      city: address.city || address.town || address.village || address.county || '',
      district: address.suburb || address.neighbourhood || address.city_district || '',
      street: address.road || address.pedestrian || address.cycleway || '',
      raw: resp.data
    };

    // حفظ الملف (نضع الأحدث بالأعلى)
    const all = JSON.parse(fs.readFileSync(DB_FILE, 'utf8') || '[]');
    all.unshift(entry);
    // نحتفظ بآخر 1000 سجل فقط
    fs.writeFileSync(DB_FILE, JSON.stringify(all.slice(0, 1000), null, 2), 'utf8');

    console.log('Received location:', entry);
    return res.json({ city: entry.city, district: entry.district, street: entry.street });
  } catch (err) {
    console.error('Error /api/geo', err && err.toString());
    return res.status(500).json({ error: 'server error' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});