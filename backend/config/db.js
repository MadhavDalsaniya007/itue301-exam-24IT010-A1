const mongoose = require('mongoose');

const connectDB = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('MONGO_URI is not defined in environment variables');
  }
  const conn = await mongoose.connect(uri);
  console.log(`[DB] Connected to MongoDB: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
};

module.exports = connectDB;
