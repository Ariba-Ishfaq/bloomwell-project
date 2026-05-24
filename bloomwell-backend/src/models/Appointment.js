const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const AppointmentSchema = new mongoose.Schema(
    {
        bookingId: { type: String, unique: true, default: () => `BW-${uuidv4().slice(0, 8).toUpperCase()}` },
        patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
        appointmentDate: { type: Date, required: true },
        appointmentTime: { type: String, required: true },
        type: { type: String, enum: ['online', 'offline'], required: true },
        status: { type: String, enum: ['pending', 'confirmed', 'cancelled', 'completed', 'no-show'], default: 'pending' },
        patientDetails: {
            name: { type: String, required: true },
            email: { type: String, required: true },
            phone: { type: String, required: true },
            age: Number,
            chiefComplaint: { type: String, maxlength: [500, 'Chief complaint cannot exceed 500 characters'] },
            currentMedications: String,
            previousDiagnosis: String,
        },
        meetingLink: String,
        clinicAddress: String,
        consultationFee: Number,
        paymentStatus: { type: String, enum: ['pending', 'paid', 'refunded', 'waived'], default: 'pending' },
        paymentMethod: { type: String, enum: ['cash', 'card', 'easypaisa', 'jazzcash', 'bank_transfer', 'insurance'] },
        notes: String,
        prescription: String,
        followUpDate: Date,
        cancelledBy: { type: String, enum: ['patient', 'doctor', 'admin'] },
        cancellationReason: String,
        cancelledAt: Date,
        reminderSent: { type: Boolean, default: false },
    },
    { timestamps: true }
);

AppointmentSchema.index({ doctor: 1, appointmentDate: 1 });
AppointmentSchema.index({ patient: 1, status: 1 });

module.exports = mongoose.model('Appointment', AppointmentSchema);