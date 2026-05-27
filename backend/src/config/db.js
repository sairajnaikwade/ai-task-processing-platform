const mongoose = require('mongoose');

const connectDB = async () => {
  const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ai_tasks';
  console.log(`Connecting to MongoDB at: ${mongoURI.replace(/:([^:@]+)@/, ':***@')}`); // log URI hiding password
  
  const options = {
    autoIndex: true, // Auto-build indexes in development, can be configured for production
  };

  try {
    await mongoose.connect(mongoURI, options);
    console.log('MongoDB successfully connected.');
    
    // Seed Demo User
    const User = require('../models/User');
    const demoEmail = 'demo@example.com';
    const demoExists = await User.findOne({ email: demoEmail });
    if (!demoExists) {
      await User.create({
        email: demoEmail,
        password: 'demouser123'
      });
      console.log('Demo user seeded successfully (demo@example.com / demouser123).');
    }
  } catch (err) {
    console.error(`MongoDB connection error: ${err.message}`);
    // Wait and retry instead of exiting immediately (critical for K8s startup coordination)
    console.log('Retrying MongoDB connection in 5 seconds...');
    setTimeout(connectDB, 5000);
  }
};

module.exports = connectDB;
