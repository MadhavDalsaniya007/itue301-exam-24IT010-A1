require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const Doctor = require('./models/Doctor');
const User = require('./models/User');

const SEED_DOCTORS = [
  {
    name: 'Dr. Aarav Mehta',
    specialization: 'Cardiology',
    consultationFee: 500,
    isAvailable: true,
  },
  {
    name: 'Dr. Priya Patel',
    specialization: 'General Medicine',
    consultationFee: 300,
    isAvailable: true,
  },
  {
    name: 'Dr. Rohan Desai',
    specialization: 'Orthopedics',
    consultationFee: 650,
    isAvailable: true,
  },
  {
    name: 'Dr. Kavita Rao',
    specialization: 'Dermatology',
    consultationFee: 450,
    isAvailable: false,
  },
];

const seed = async () => {
  try {
    await connectDB();

    for (const docData of SEED_DOCTORS) {
      await Doctor.findOneAndUpdate(
        { name: docData.name },
        { $set: docData },
        { upsert: true, returnDocument: 'after', runValidators: true }
      );
    }
    console.log(`[SEED] Ensured ${SEED_DOCTORS.length} doctors (1 unavailable).`);

    const hashedPassword = await bcrypt.hash('Password123', 10);

    await User.findOneAndUpdate(
      { email: 'doctor@medislot.com' },
      {
        $set: {
          name: 'Dr. Aarav Mehta',
          email: 'doctor@medislot.com',
          password: hashedPassword,
          phone: '9876543210',
          role: 'doctor',
        },
      },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );

    await User.findOneAndUpdate(
      { email: 'patient@medislot.com' },
      {
        $set: {
          name: 'Madhav Dalsaniya',
          email: 'patient@medislot.com',
          password: hashedPassword,
          phone: '9123456789',
          role: 'patient',
        },
      },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );

    console.log('[SEED] Ensured demo accounts:');
    console.log('  Doctor : doctor@medislot.com / Password123 (role: doctor)');
    console.log('  Patient: patient@medislot.com / Password123 (role: patient)');

    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error('[SEED] Failed:', err.message);
    process.exit(1);
  }
};

seed();
