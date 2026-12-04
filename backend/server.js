require('dotenv').config();
const { validateEnv } = require('./src/config/env');
const connectDB = require('./src/config/db');
const createApp = require('./src/app');

validateEnv();

const port = Number(process.env.PORT) || 5000;
const app = createApp();

connectDB()
  .then(() => {
    app.listen(port, () => {
      console.log(`Harvee API listening on port ${port}`);
    });
  })
  .catch((error) => {
    console.error('Failed to connect to MongoDB');
    console.error(error.message);
    process.exit(1);
  });
