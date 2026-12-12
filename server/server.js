require('dotenv').config();
const { validateEnv } = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');

try {
  validateEnv();
} catch (error) {
  console.error('Configuration error:', error.message);
  process.exit(1);
}

const PORT = process.env.PORT || 5001;

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error('MongoDB connection error:', error.message);
    process.exit(1);
  });
