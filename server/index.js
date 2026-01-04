const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { MongoMemoryServer } = require('mongodb-memory-server');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/skills', require('./routes/skillRoutes'));
app.use('/api/assessment', require('./routes/assessmentRoutes'));

// Basic Route
app.get('/', (req, res) => {
  res.send('SkillGate API is running');
});

// MongoDB Connection
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/skillgate', {
      serverSelectionTimeoutMS: 5000 // Fail fast if not available
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (err) {
    console.log('Local MongoDB connection failed, attempting to start in-memory database...');
    try {
      const mongod = await MongoMemoryServer.create();
      const uri = mongod.getUri();
      console.log('In-memory MongoDB URI:', uri);
      
      const conn = await mongoose.connect(uri);
      console.log(`In-memory MongoDB Connected: ${conn.connection.host}`);
    } catch (memErr) {
      console.error('Failed to start in-memory MongoDB:', memErr);
      console.log('Continuing without database connection for limited API availability');
    }
  }
};

connectDB();
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
