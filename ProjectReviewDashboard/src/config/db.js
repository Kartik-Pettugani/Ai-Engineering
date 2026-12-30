import mongoose from "mongoose";

export async function connectDatabase(uri) {
  const mongoUri = (uri ?? process.env.MONGODB_URI)?.trim();
  if (!mongoUri) {
    throw new Error("Configure MONGODB_URI in .env.");
  }
  await mongoose.connect(mongoUri);
  return mongoose.connection;
}
