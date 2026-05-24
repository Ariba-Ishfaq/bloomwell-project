require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Blog = require('../models/Blog');

const seedData = async () => {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB connected for seeding...');

    if (process.argv[2] === '--clear') {
        await User.deleteMany();
        await Doctor.deleteMany();
        await Blog.deleteMany();
        console.log('🗑️  All data cleared.');
        process.exit(0);
    }

    const adminPassword = await bcrypt.hash('Admin@1234', 12);
    const docPassword = await bcrypt.hash('Doctor@1234', 12);

    const adminUser = await User.create({ name: 'Ariba Ishfaq', email: 'admin@bloomwell.com', password: adminPassword, role: 'admin', isEmailVerified: true });

    const doctorUsers = await User.insertMany([
        { name: 'Dr. Sarah Ahmed', email: 'sarah@bloomwell.com', password: docPassword, role: 'doctor', isEmailVerified: true },
        { name: 'Dr. Zara Malik', email: 'zara@bloomwell.com', password: docPassword, role: 'doctor', isEmailVerified: true },
        { name: 'Dr. Hassan Ali', email: 'hassan@bloomwell.com', password: docPassword, role: 'doctor', isEmailVerified: true },
        { name: 'Dr. Nadia Khan', email: 'nadia@bloomwell.com', password: docPassword, role: 'doctor', isEmailVerified: true },
    ]);

    await Doctor.insertMany([
        { user: doctorUsers[0]._id, name: 'Dr. Sarah Ahmed', specialization: 'Gynecology & PCOS Specialist', qualifications: ['MBBS', 'FCPS Gynecology'], experience: 12, bio: 'Leading PCOS specialist with 12 years of experience.', rating: 4.9, totalReviews: 248, consultationFee: { online: 1500, offline: 2500 }, clinic: { name: 'Bloom Women Clinic', address: '123 Main Blvd, F-7/3', city: 'Islamabad', phone: '+92-51-1234567' }, onlineMeetLink: 'https://meet.google.com/bloom-sarah', pcosSpecialties: ['Gynecology', 'Reproductive Medicine'], languages: ['English', 'Urdu'], availability: [{ day: 'Monday', startTime: '09:00', endTime: '17:00', isOnline: true, isOffline: true }, { day: 'Wednesday', startTime: '09:00', endTime: '17:00', isOnline: true, isOffline: true }], isActive: true },
        { user: doctorUsers[1]._id, name: 'Dr. Zara Malik', specialization: 'Endocrinology', qualifications: ['MBBS', 'MRCP'], experience: 9, bio: 'Specialises in hormonal disorders and PCOS.', rating: 4.8, totalReviews: 185, consultationFee: { online: 2000, offline: 3000 }, clinic: { name: 'EndoCare Centre', address: '45 Garden Town', city: 'Lahore', phone: '+92-42-9876543' }, onlineMeetLink: 'https://meet.google.com/bloom-zara', pcosSpecialties: ['Endocrinology'], languages: ['English', 'Urdu'], availability: [{ day: 'Tuesday', startTime: '10:00', endTime: '18:00', isOnline: true, isOffline: true }, { day: 'Thursday', startTime: '10:00', endTime: '18:00', isOnline: true, isOffline: true }], isActive: true },
        { user: doctorUsers[2]._id, name: 'Dr. Hassan Ali', specialization: 'Reproductive Medicine', qualifications: ['MBBS', 'MRCOG'], experience: 15, bio: 'Expert in reproductive medicine and fertility.', rating: 4.7, totalReviews: 312, consultationFee: { online: 2500, offline: 4000 }, clinic: { name: 'Fertility First', address: '7 Clifton Block 5', city: 'Karachi', phone: '+92-21-5551234' }, onlineMeetLink: 'https://meet.google.com/bloom-hassan', pcosSpecialties: ['Reproductive Medicine'], languages: ['English', 'Urdu'], availability: [{ day: 'Monday', startTime: '11:00', endTime: '19:00', isOnline: true, isOffline: true }], isActive: true },
        { user: doctorUsers[3]._id, name: 'Dr. Nadia Khan', specialization: 'Nutrition & Integrative Medicine', qualifications: ['MBBS', 'MSc Clinical Nutrition'], experience: 7, bio: 'Combines nutrition with PCOS management.', rating: 4.9, totalReviews: 156, consultationFee: { online: 1200, offline: 1800 }, clinic: { name: 'NutriBloom Clinic', address: '22 Peshawar Road', city: 'Rawalpindi', phone: '+92-51-4445566' }, onlineMeetLink: 'https://meet.google.com/bloom-nadia', pcosSpecialties: ['Nutrition'], languages: ['English', 'Urdu'], availability: [{ day: 'Monday', startTime: '09:00', endTime: '15:00', isOnline: true, isOffline: true }, { day: 'Saturday', startTime: '10:00', endTime: '14:00', isOnline: true, isOffline: false }], isActive: true },
    ]);

    await Blog.create([
        { title: "Understanding PCOS: A Complete Beginner's Guide", excerpt: "PCOS affects 1 in 10 women. Learn what it is and what you can do today.", content: "PCOS is one of the most common hormonal disorders in women of reproductive age...", author: adminUser._id, category: 'PCOS Basics', tags: ['pcos', 'hormones', 'beginner'], status: 'published', isFeatured: true },
        { title: 'Seed Cycling for PCOS: A Step-by-Step Guide', excerpt: "Seed cycling supports hormonal balance naturally. Here's exactly how to do it.", content: "Seed cycling involves eating specific seeds during different phases of your cycle...", author: adminUser._id, category: 'Seed Cycling', tags: ['seed cycling', 'natural', 'hormones'], status: 'published', isFeatured: true },
    ]);

    console.log('✅ Database seeded!');
    console.log('📧 Admin: admin@bloomwell.com / Admin@1234');
    console.log('📧 Doctor: sarah@bloomwell.com / Doctor@1234');
    process.exit(0);
};

seedData().catch((err) => { console.error('❌ Seeder error:', err); process.exit(1); });