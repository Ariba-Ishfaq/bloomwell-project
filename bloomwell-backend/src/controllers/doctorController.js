const Doctor = require('../models/Doctor');
const asyncHandler = require('../middleware/asyncHandler');
const ErrorResponse = require('../utils/ErrorResponse');

exports.getDoctors = asyncHandler(async (req, res, next) => {
    const { specialization, pcosSpecialty, city, type, minRating, maxFee, language, page = 1, limit = 12, sort = '-rating' } = req.query;
    const query = { isActive: true };
    if (specialization) query.specialization = new RegExp(specialization, 'i');
    if (pcosSpecialty) query.pcosSpecialties = pcosSpecialty;
    if (city) query['clinic.city'] = new RegExp(city, 'i');
    if (language) query.languages = { $in: [new RegExp(language, 'i')] };
    if (minRating) query.rating = { $gte: parseFloat(minRating) };
    if (maxFee) query.$or = [{ 'consultationFee.online': { $lte: parseInt(maxFee) } }, { 'consultationFee.offline': { $lte: parseInt(maxFee) } }];
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [doctors, total] = await Promise.all([Doctor.find(query).populate('user', 'name email').sort(sort).skip(skip).limit(parseInt(limit)).select('-availability'), Doctor.countDocuments(query)]);
    res.status(200).json({ success: true, count: doctors.length, total, totalPages: Math.ceil(total / parseInt(limit)), currentPage: parseInt(page), data: doctors });
});

exports.getDoctor = asyncHandler(async (req, res, next) => {
    const doctor = await Doctor.findById(req.params.id).populate('user', 'name email');
    if (!doctor || !doctor.isActive) return next(new ErrorResponse('Doctor not found', 404));
    res.status(200).json({ success: true, data: doctor });
});

exports.getDoctorSlots = asyncHandler(async (req, res, next) => {
    const { date, type = 'online' } = req.query;
    if (!date) return next(new ErrorResponse('Please provide a date (YYYY-MM-DD)', 400));
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor || !doctor.isActive) return next(new ErrorResponse('Doctor not found', 404));
    const Appointment = require('../models/Appointment');
    const targetDate = new Date(date);
    const dayName = targetDate.toLocaleDateString('en-US', { weekday: 'long' });
    const daySchedule = doctor.availability.find((a) => a.day === dayName && (type === 'online' ? a.isOnline : a.isOffline));
    if (!daySchedule) return res.status(200).json({ success: true, data: { slots: [], message: `Doctor is not available on ${dayName}` } });
    const slots = generateTimeSlots(daySchedule.startTime, daySchedule.endTime, 30);
    const startOfDay = new Date(date); startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date); endOfDay.setHours(23, 59, 59, 999);
    const bookedAppointments = await Appointment.find({ doctor: req.params.id, appointmentDate: { $gte: startOfDay, $lte: endOfDay }, type, status: { $in: ['pending', 'confirmed'] } }).select('appointmentTime');
    const bookedTimes = bookedAppointments.map((a) => a.appointmentTime);
    const availableSlots = slots.map((slot) => ({ time: slot, available: !bookedTimes.includes(slot) }));
    res.status(200).json({ success: true, data: { doctorId: req.params.id, date, type, dayName, slots: availableSlots } });
});

function generateTimeSlots(startTime, endTime, intervalMinutes) {
    const slots = [];
    const [startH, startM] = startTime.split(':').map(Number);
    const [endH, endM] = endTime.split(':').map(Number);
    let current = startH * 60 + startM;
    const end = endH * 60 + endM;
    while (current < end) {
        const h = Math.floor(current / 60).toString().padStart(2, '0');
        const m = (current % 60).toString().padStart(2, '0');
        slots.push(`${h}:${m}`);
        current += intervalMinutes;
    }
    return slots;
}

exports.createDoctorProfile = asyncHandler(async (req, res, next) => {
    const existing = await Doctor.findOne({ user: req.user._id });
    if (existing) return next(new ErrorResponse('Doctor profile already exists', 400));
    req.body.user = req.user._id;
    req.body.name = req.user.name;
    const doctor = await Doctor.create(req.body);
    res.status(201).json({ success: true, data: doctor });
});

exports.updateDoctorProfile = asyncHandler(async (req, res, next) => {
    let doctor = await Doctor.findById(req.params.id);
    if (!doctor) return next(new ErrorResponse('Doctor not found', 404));
    if (doctor.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') return next(new ErrorResponse('Not authorised', 403));
    doctor = await Doctor.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    res.status(200).json({ success: true, data: doctor });
});

exports.getMyProfile = asyncHandler(async (req, res, next) => {
    const doctor = await Doctor.findOne({ user: req.user._id });
    if (!doctor) return next(new ErrorResponse('Doctor profile not found', 404));
    res.status(200).json({ success: true, data: doctor });
});