const mongoose = require('mongoose');

const AvailabilitySlotSchema = new mongoose.Schema({
    day: { type: String, enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    isOnline: { type: Boolean, default: true },
    isOffline: { type: Boolean, default: true },
});

const DoctorSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
        name: { type: String, required: true, trim: true },
        specialization: { type: String, required: true, trim: true },
        qualifications: [String],
        experience: { type: Number, required: true },
        bio: { type: String, maxlength: [1000, 'Bio cannot exceed 1000 characters'] },
        photo: { type: String, default: null },
        rating: { type: Number, min: 1, max: 5, default: 5 },
        totalReviews: { type: Number, default: 0 },
        consultationFee: {
            online: { type: Number, required: true, default: 500 },
            offline: { type: Number, required: true, default: 1000 },
        },
        clinic: { name: String, address: String, city: String, phone: String, googleMapsLink: String },
        onlineMeetLink: String,
        availability: [AvailabilitySlotSchema],
        isActive: { type: Boolean, default: true },
        pcosSpecialties: { type: [String], enum: ['Gynecology', 'Endocrinology', 'Reproductive Medicine', 'Nutrition', 'Dermatology', 'Mental Health', 'General Medicine'] },
        languages: [String],
        acceptsInsurance: { type: Boolean, default: false },
    },
    { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

module.exports = mongoose.model('Doctor', DoctorSchema);