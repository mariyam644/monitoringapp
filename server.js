const express = require('express');
const cors = require('cors');
const admin = require('firebase-admin');
const fetch = require('node-fetch');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// ==================== Firebase Setup ====================
const serviceAccount = {
  type: process.env.FIREBASE_TYPE,
  project_id: process.env.FIREBASE_PROJECT_ID,
  private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
  private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  client_email: process.env.FIREBASE_CLIENT_EMAIL,
  client_id: process.env.FIREBASE_CLIENT_ID,
  auth_uri: process.env.FIREBASE_AUTH_URI,
  token_uri: process.env.FIREBASE_TOKEN_URI,
  auth_provider_x509_cert_url: process.env.FIREBASE_AUTH_PROVIDER_CERT_URL,
  client_x509_cert_url: process.env.FIREBASE_CLIENT_CERT_URL
};

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: process.env.FIREBASE_DATABASE_URL
});

const db = admin.firestore();

// Test Firestore connection on startup
db.collection('devices').get()
  .then(snap => console.log(`Firestore connected. Found ${snap.size} devices`))
  .catch(err => console.error("Firestore connection error:", err));
// ========================================================

// Middleware
app.use(cors());
app.use(express.json());

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    status: 'Server is running',
    endpoints: {
      devices: '/api/devices',
      maps: '/api/maps'
    },
    firebaseProject: process.env.FIREBASE_PROJECT_ID
  });
});

// API Endpoints
app.get('/api/devices', async (req, res) => {
  try {
    const snapshot = await db.collection('devices').get();
    const devices = [];
    
    snapshot.forEach(doc => {
      devices.push({ 
        id: doc.id, 
        name: doc.data().name || 'No Name',
        temp: doc.data().temp || 0,
        humidity: doc.data().humidity || 0,
        wind: doc.data().wind || 0,
        gas: doc.data().gas || 'Normal',
        location: doc.data().location || { lat: 0, lng: 0 }
      });
    });
    
    res.json({
      status: 'success',
      count: devices.length,
      devices
    });
    
  } catch (error) {
    console.error("Firebase Error:", error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch devices',
      error: error.message
    });
  }
});

// Google Maps API Proxy
app.get('/api/maps', async (req, res) => {
  try {
    const response = await fetch(
      `https://maps.googleapis.com/maps/api/js?key=${process.env.GOOGLE_MAPS_API_KEY}&libraries=places`
    );
    const data = await response.text();
    res.type('application/javascript').send(data);
  } catch (error) {
    console.error("Google Maps Error:", error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to load Maps API',
      error: error.message
    });
  }
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'Endpoint not found',
    availableEndpoints: ['/', '/api/devices', '/api/maps']
  });
});

// Error Handler
app.use((err, req, res, next) => {
  console.error('Server Error:', err);
  res.status(500).json({
    status: 'error',
    message: 'Internal server error',
    error: err.message
  });
});

// Start Server
app.listen(PORT, () => {
  console.log(`\n=== Server Started ===`);
  console.log(`Local: http://localhost:${PORT}`);
  console.log(`Firebase Project: ${process.env.FIREBASE_PROJECT_ID}`);
  console.log(`Press CTRL+C to stop\n`);
});