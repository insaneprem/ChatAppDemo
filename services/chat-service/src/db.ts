import * as mongoose from 'mongoose';
import { config } from './config';

export async function connectMongo(): Promise<void> {
  try {
    mongoose.connection.on('connected', () => {
      console.log('MongoDB connected successfully in Chat Service.');
    });

    mongoose.connection.on('error', (err) => {
      console.error('MongoDB connection error in Chat Service:', err);
    });

    await mongoose.connect(config.mongoUrl);
  } catch (error) {
    console.error('Failed to connect to MongoDB in Chat Service:', error);
    throw error;
  }
}

export async function disconnectMongo(): Promise<void> {
  try {
    await mongoose.disconnect();
    console.log('MongoDB connection closed in Chat Service.');
  } catch (error) {
    console.error('Error closing MongoDB connection in Chat Service:', error);
  }
}
