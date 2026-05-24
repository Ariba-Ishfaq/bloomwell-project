const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const asyncHandler = require('../middleware/asyncHandler');
const ErrorResponse = require('../utils/ErrorResponse');
const { sendAppointmentConfirmation, sendAppointmentCancellation } = require('../utils/emailService');

// @desc    Book an appointment
// @route   POST /api/appointments
// @access  Private
exports.bookAppointment = asyncHandler(async (req, res, next) => {
    const {
        doctorId,
        appointmentDate,
        appointmentTime,
        type,
        patientDetails,
    } = req.body;

    // 1. Validate doctor exists
    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isActive) {
        return next(new ErrorResponse('Doctor not found or unavailable', 404));
    }

    // 2. Check the slot is available
    const startOfDay = new Date(appointmentDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(appointmentDate);
    endOfDay.setHours(23, 59, 59, 999);

    const slotTaken = await Appointment.findOne({
        doctor: doctorId,
        appointmentDate: { $gte: startOfDay, $lte: endOfDay },
        appointmentTime,
        type,
        status: { $in: ['pending', 'confirmed'] },
    });

    if (slotTaken) {
        return next(new ErrorResponse('This time slot is already booked. Please choose another.', 409));
    }

    // 3. Check appointment is not in the past
    const appointmentDateTime = new Date(appointmentDate);
    const [hours, minutes] = appointmentTime.split(':').map(Number);
    appointmentDateTime.setHours(hours, minutes, 0, 0);

    if (appointmentDateTime < new Date()) {
        return next(new ErrorResponse('Cannot book appointments in the past', 400));
    }

    // 4. Set fee and location details
    const consultationFee = type === 'online'
        ? doctor.consultationFee.online
        : doctor.consultationFee.offline;

    const clinicAddress = type === 'offline'
        ? `${doctor.clinic.name}, ${doctor.clinic.address}, ${doctor.clinic.city}`
        : null;

    const meetingLink = type === 'online' ? doctor.onlineMeetLink || generateMeetLink() : null;

    // 5. Create appointment
    const appointment = await Appointment.create({
        patient: req.user._id,
        doctor: doctorId,
        appointmentDate,
        appointmentTime,
        type,
        patientDetails: {
            ...patientDetails,
            name: patientDetails.name || req.user.name,
            email: patientDetails.email || req.user.email,
        },
        consultationFee,
        clinicAddress,
        meetingLink,
        status: 'pending',
    });

    // 6. Populate for response
    await appointment.populate([
        { path: 'patient', select: 'name email' },
        { path: 'doctor', select: 'name specialization clinic onlineMeetLink' },
    ]);

    // 7. Send confirmation email to the EMAIL THE PATIENT TYPED IN THE FORM
    // NOT req.user.email (which is the logged-in admin/user email)
    const patientForEmail = {
        name: patientDetails.name || req.user.name,
        email: patientDetails.email || req.user.email,  // ← form email, not login email
    };

    sendAppointmentConfirmation(appointment, patientForEmail, doctor).catch((err) =>
        console.warn('Confirmation email failed:', err.message)
    );

    res.status(201).json({
        success: true,
        message: 'Appointment booked successfully!',
        data: appointment,
    });
});

// Generate a simple meet link
function generateMeetLink() {
    const id = Math.random().toString(36).substring(2, 12);
    return `https://meet.bloomwell.com/session/${id}`;
}

// @desc    Get patient's own appointments
// @route   GET /api/appointments/my
// @access  Private
exports.getMyAppointments = asyncHandler(async (req, res, next) => {
    const { status, upcoming, page = 1, limit = 10 } = req.query;

    const query = { patient: req.user._id };
    if (status) query.status = status;
    if (upcoming === 'true') {
        query.appointmentDate = { $gte: new Date() };
        query.status = { $in: ['pending', 'confirmed'] };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [appointments, total] = await Promise.all([
        Appointment.find(query)
            .populate('doctor', 'name specialization photo rating clinic')
            .sort({ appointmentDate: upcoming === 'true' ? 1 : -1 })
            .skip(skip)
            .limit(parseInt(limit)),
        Appointment.countDocuments(query),
    ]);

    res.status(200).json({
        success: true,
        count: appointments.length,
        total,
        totalPages: Math.ceil(total / parseInt(limit)),
        currentPage: parseInt(page),
        data: appointments,
    });
});

// @desc    Get doctor's appointment schedule
// @route   GET /api/appointments/doctor-schedule
// @access  Private (doctor)
exports.getDoctorSchedule = asyncHandler(async (req, res, next) => {
    const doctor = await Doctor.findOne({ user: req.user._id });
    if (!doctor) {
        return next(new ErrorResponse('Doctor profile not found', 404));
    }

    const { date, status, page = 1, limit = 20 } = req.query;
    const query = { doctor: doctor._id };

    if (status) query.status = status;
    if (date) {
        const start = new Date(date);
        start.setHours(0, 0, 0, 0);
        const end = new Date(date);
        end.setHours(23, 59, 59, 999);
        query.appointmentDate = { $gte: start, $lte: end };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [appointments, total] = await Promise.all([
        Appointment.find(query)
            .populate('patient', 'name email avatar')
            .sort({ appointmentDate: 1, appointmentTime: 1 })
            .skip(skip)
            .limit(parseInt(limit)),
        Appointment.countDocuments(query),
    ]);

    res.status(200).json({
        success: true,
        count: appointments.length,
        total,
        totalPages: Math.ceil(total / parseInt(limit)),
        data: appointments,
    });
});

// @desc    Get single appointment by ID
// @route   GET /api/appointments/:id
// @access  Private
exports.getAppointment = asyncHandler(async (req, res, next) => {
    const appointment = await Appointment.findById(req.params.id)
        .populate('patient', 'name email avatar pcosProfile')
        .populate('doctor', 'name specialization photo clinic consultationFee');

    if (!appointment) {
        return next(new ErrorResponse('Appointment not found', 404));
    }

    const isPatient = appointment.patient._id.toString() === req.user._id.toString();
    let isDoctor = false;
    if (req.user.role === 'doctor') {
        const doc = await Doctor.findOne({ user: req.user._id });
        isDoctor = doc && appointment.doctor._id.toString() === doc._id.toString();
    }

    if (!isPatient && !isDoctor && req.user.role !== 'admin') {
        return next(new ErrorResponse('Not authorised to view this appointment', 403));
    }

    res.status(200).json({ success: true, data: appointment });
});

// @desc    Cancel appointment
// @route   PUT /api/appointments/:id/cancel
// @access  Private
exports.cancelAppointment = asyncHandler(async (req, res, next) => {
    const appointment = await Appointment.findById(req.params.id)
        .populate('patient', 'name email')
        .populate('doctor', 'name specialization');

    if (!appointment) {
        return next(new ErrorResponse('Appointment not found', 404));
    }

    if (['completed', 'cancelled'].includes(appointment.status)) {
        return next(new ErrorResponse(`Appointment is already ${appointment.status}`, 400));
    }

    const isPatient = appointment.patient._id.toString() === req.user._id.toString();
    let isDoctor = false;
    if (req.user.role === 'doctor') {
        const doc = await Doctor.findOne({ user: req.user._id });
        isDoctor = doc && appointment.doctor._id.toString() === doc._id.toString();
    }

    if (!isPatient && !isDoctor && req.user.role !== 'admin') {
        return next(new ErrorResponse('Not authorised to cancel this appointment', 403));
    }

    appointment.status = 'cancelled';
    appointment.cancelledBy = req.user.role === 'admin' ? 'admin' : isDoctor ? 'doctor' : 'patient';
    appointment.cancellationReason = req.body.reason || 'No reason provided';
    appointment.cancelledAt = Date.now();

    await appointment.save();

    // Send cancellation to the patient's stored email
    const patientForEmail = {
        name: appointment.patientDetails?.name || appointment.patient.name,
        email: appointment.patientDetails?.email || appointment.patient.email,
    };

    sendAppointmentCancellation(appointment, patientForEmail, appointment.doctor).catch((err) =>
        console.warn('Cancellation email failed:', err.message)
    );

    res.status(200).json({ success: true, message: 'Appointment cancelled', data: appointment });
});

// @desc    Doctor confirms appointment
// @route   PUT /api/appointments/:id/confirm
// @access  Private (doctor)
exports.confirmAppointment = asyncHandler(async (req, res, next) => {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return next(new ErrorResponse('Appointment not found', 404));

    const doctor = await Doctor.findOne({ user: req.user._id });
    if (!doctor || appointment.doctor.toString() !== doctor._id.toString()) {
        return next(new ErrorResponse('Not authorised', 403));
    }

    appointment.status = 'confirmed';
    if (req.body.meetingLink) appointment.meetingLink = req.body.meetingLink;
    await appointment.save();

    res.status(200).json({ success: true, data: appointment });
});

// @desc    Doctor marks appointment as complete
// @route   PUT /api/appointments/:id/complete
// @access  Private (doctor)
exports.completeAppointment = asyncHandler(async (req, res, next) => {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return next(new ErrorResponse('Appointment not found', 404));

    const doctor = await Doctor.findOne({ user: req.user._id });
    if (!doctor || appointment.doctor.toString() !== doctor._id.toString()) {
        return next(new ErrorResponse('Not authorised', 403));
    }

    appointment.status = 'completed';
    if (req.body.notes) appointment.notes = req.body.notes;
    if (req.body.prescription) appointment.prescription = req.body.prescription;
    if (req.body.followUpDate) appointment.followUpDate = req.body.followUpDate;
    if (req.body.paymentStatus) appointment.paymentStatus = req.body.paymentStatus;
    if (req.body.paymentMethod) appointment.paymentMethod = req.body.paymentMethod;

    await appointment.save();
    res.status(200).json({ success: true, data: appointment });
});

// @desc    Get appointment stats (admin)
// @route   GET /api/appointments/stats
// @access  Private (admin)
exports.getStats = asyncHandler(async (req, res, next) => {
    const stats = await Appointment.aggregate([
        {
            $group: {
                _id: '$status',
                count: { $sum: 1 },
                totalRevenue: { $sum: '$consultationFee' },
            },
        },
    ]);

    const typeStats = await Appointment.aggregate([
        { $match: { status: { $in: ['confirmed', 'completed'] } } },
        { $group: { _id: '$type', count: { $sum: 1 } } },
    ]);

    res.status(200).json({ success: true, data: { statusStatus: stats, typeStats } });
});