const crypto = require('crypto');
const User = require('../models/User');
const asyncHandler = require('../middleware/asyncHandler');
const ErrorResponse = require('../utils/ErrorResponse');
const { sendWelcomeEmail, sendPasswordReset } = require('../utils/emailService');

const sendTokenResponse = (user, statusCode, res) => {
    const token = user.getSignedJwtToken();
    const options = {
        expires: new Date(Date.now() + parseInt(process.env.JWT_COOKIE_EXPIRE) * 24 * 60 * 60 * 1000),
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
    };
    res.status(statusCode).cookie('token', token, options).json({
        success: true,
        token,
        data: { _id: user._id, name: user.name, email: user.email, role: user.role, avatar: user.avatar },
    });
};

exports.register = asyncHandler(async (req, res, next) => {
    const { name, email, password, role } = req.body;
    const allowedRole = role === 'doctor' ? 'doctor' : 'user';
    const user = await User.create({ name, email, password, role: allowedRole });
    sendWelcomeEmail(user).catch((err) => console.warn('Welcome email failed:', err.message));
    sendTokenResponse(user, 201, res);
});

exports.login = asyncHandler(async (req, res, next) => {
    const { email, password } = req.body;
    if (!email || !password) return next(new ErrorResponse('Please provide email and password', 400));
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.matchPassword(password))) return next(new ErrorResponse('Invalid email or password', 401));
    user.lastLogin = Date.now();
    await user.save({ validateBeforeSave: false });
    sendTokenResponse(user, 200, res);
});

exports.logout = asyncHandler(async (req, res, next) => {
    res.cookie('token', 'none', { expires: new Date(Date.now() + 10 * 1000), httpOnly: true });
    res.status(200).json({ success: true, message: 'Logged out successfully' });
});

exports.getMe = asyncHandler(async (req, res, next) => {
    const user = await User.findById(req.user.id);
    res.status(200).json({ success: true, data: user });
});

exports.updateProfile = asyncHandler(async (req, res, next) => {
    const fieldsToUpdate = {
        name: req.body.name,
        'pcosProfile.diagnosedYear': req.body.diagnosedYear,
        'pcosProfile.symptoms': req.body.symptoms,
        'pcosProfile.dietPreference': req.body.dietPreference,
    };
    Object.keys(fieldsToUpdate).forEach((key) => fieldsToUpdate[key] === undefined && delete fieldsToUpdate[key]);
    const user = await User.findByIdAndUpdate(req.user.id, fieldsToUpdate, { new: true, runValidators: true });
    res.status(200).json({ success: true, data: user });
});

exports.changePassword = asyncHandler(async (req, res, next) => {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id).select('+password');
    if (!(await user.matchPassword(currentPassword))) return next(new ErrorResponse('Current password is incorrect', 400));
    user.password = newPassword;
    await user.save();
    sendTokenResponse(user, 200, res);
});

exports.forgotPassword = asyncHandler(async (req, res, next) => {
    const user = await User.findOne({ email: req.body.email });
    if (!user) return next(new ErrorResponse('No user found with that email', 404));
    const resetToken = user.getResetPasswordToken();
    await user.save({ validateBeforeSave: false });
    try {
        await sendPasswordReset(user, resetToken);
        res.status(200).json({ success: true, message: 'Password reset email sent' });
    } catch (err) {
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;
        await user.save({ validateBeforeSave: false });
        return next(new ErrorResponse('Email could not be sent', 500));
    }
});

exports.resetPassword = asyncHandler(async (req, res, next) => {
    const resetPasswordToken = crypto.createHash('sha256').update(req.params.resetToken).digest('hex');
    const user = await User.findOne({ resetPasswordToken, resetPasswordExpire: { $gt: Date.now() } });
    if (!user) return next(new ErrorResponse('Invalid or expired reset token', 400));
    user.password = req.body.password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();
    sendTokenResponse(user, 200, res);
});