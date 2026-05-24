const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const UserSchema = new mongoose.Schema(
    {
        name: { type: String, required: [true, 'Please provide your name'], trim: true, maxlength: [80, 'Name cannot exceed 80 characters'] },
        email: { type: String, required: [true, 'Please provide an email'], unique: true, lowercase: true, match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'] },
        password: { type: String, required: [true, 'Please provide a password'], minlength: [8, 'Password must be at least 8 characters'], select: false },
        role: { type: String, enum: ['user', 'doctor', 'admin'], default: 'user' },
        avatar: { type: String, default: null },
        pcosProfile: {
            diagnosedYear: Number,
            symptoms: [String],
            currentMedications: [String],
            dietPreference: { type: String, enum: ['vegetarian', 'vegan', 'non-vegetarian', 'pescatarian', 'none'], default: 'none' },
        },
        isEmailVerified: { type: Boolean, default: false },
        resetPasswordToken: String,
        resetPasswordExpire: Date,
        lastLogin: Date,
    },
    { timestamps: true }
);

UserSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

UserSchema.methods.getSignedJwtToken = function () {
    return jwt.sign({ id: this._id, role: this.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE });
};

UserSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

UserSchema.methods.getResetPasswordToken = function () {
    const resetToken = crypto.randomBytes(20).toString('hex');
    this.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    this.resetPasswordExpire = Date.now() + 10 * 60 * 1000;
    return resetToken;
};

module.exports = mongoose.model('User', UserSchema);