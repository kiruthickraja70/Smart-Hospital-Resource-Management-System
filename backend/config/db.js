import mongoose from 'mongoose';

export const isDemoMode = () =>
  process.env.DB_MODE === 'demo' || process.argv.includes('--demo');

export const getTargetDbName = () =>
  isDemoMode() ? (process.env.DEMO_DB_NAME || 'smart_hospital_demo') : undefined;

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MongoDB connection error: MONGODB_URI is not defined in backend/.env');
    process.exit(1);
  }

  const dbName = getTargetDbName();
  const options = {
    serverSelectionTimeoutMS: 10000,
    ...(dbName ? { dbName } : {}),
  };

  try {
    const conn = await mongoose.connect(uri, options);
    console.log(`MongoDB Connected: ${conn.connection.host} (DB: ${conn.connection.name})`);
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;