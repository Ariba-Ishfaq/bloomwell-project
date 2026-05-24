const nodemailer = require('nodemailer');

const sendEmail = async (options) => {
    const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT),
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    const message = {
        from: `${process.env.FROM_NAME} <${process.env.FROM_EMAIL}>`,
        to: options.email,
        subject: options.subject,
        html: options.html || options.message,
    };
    await transporter.sendMail(message);
};

exports.sendWelcomeEmail = async (user) => {
    await sendEmail({
        email: user.email,
        subject: '🌸 Welcome to BloomWell',
        html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:40px;background:#fff8f9;border-radius:16px;">
      <h1 style="color:#e8547a;text-align:center;">🌸 BloomWell</h1>
      <h2 style="color:#2d1b2e;">Welcome, ${user.name}! 💕</h2>
      <p style="color:#6b3a5a;line-height:1.7;">We're so glad you're here. BloomWell is your safe space to understand PCOS, explore lifestyle solutions, connect with expert doctors, and chat with BloomBot.</p>
      <div style="text-align:center;margin-top:32px;">
        <a href="${process.env.CLIENT_URL}" style="background:linear-gradient(135deg,#e8547a,#c2185b);color:white;padding:14px 32px;border-radius:50px;text-decoration:none;font-weight:600;">Start Your Journey 🌸</a>
      </div>
    </div>`,
    });
};

exports.sendAppointmentConfirmation = async (appointment, patient, doctor) => {
    const dateStr = new Date(appointment.appointmentDate).toLocaleDateString('en-PK', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    await sendEmail({
        email: patient.email,
        subject: `✅ Appointment Confirmed – ${doctor.name}`,
        html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:40px;background:#fff8f9;border-radius:16px;">
      <h1 style="color:#e8547a;text-align:center;">🌸 BloomWell</h1>
      <h2 style="color:#2d1b2e;">Appointment Confirmed ✅</h2>
      <div style="background:white;border-radius:12px;padding:24px;border-left:4px solid #e8547a;margin:20px 0;">
        <p><strong>Booking ID:</strong> ${appointment.bookingId}</p>
        <p><strong>Doctor:</strong> ${doctor.name}</p>
        <p><strong>Date:</strong> ${dateStr}</p>
        <p><strong>Time:</strong> ${appointment.appointmentTime}</p>
        <p><strong>Type:</strong> ${appointment.type === 'online' ? '💻 Online' : '🏥 In-Person'}</p>
        ${appointment.meetingLink ? `<p><strong>Link:</strong> <a href="${appointment.meetingLink}">${appointment.meetingLink}</a></p>` : ''}
        ${appointment.clinicAddress ? `<p><strong>Address:</strong> ${appointment.clinicAddress}</p>` : ''}
        <p><strong>Fee:</strong> PKR ${appointment.consultationFee}</p>
      </div>
    </div>`,
    });
};

exports.sendAppointmentCancellation = async (appointment, patient, doctor) => {
    await sendEmail({
        email: patient.email,
        subject: `❌ Appointment Cancelled – ${appointment.bookingId}`,
        html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:40px;background:#fff8f9;border-radius:16px;">
      <h1 style="color:#e8547a;text-align:center;">🌸 BloomWell</h1>
      <h2 style="color:#2d1b2e;">Appointment Cancelled</h2>
      <p style="color:#6b3a5a;">Your appointment (${appointment.bookingId}) with <strong>${doctor.name}</strong> has been cancelled.</p>
      ${appointment.cancellationReason ? `<p><strong>Reason:</strong> ${appointment.cancellationReason}</p>` : ''}
    </div>`,
    });
};

exports.sendPasswordReset = async (user, resetToken) => {
    const resetUrl = `${process.env.CLIENT_URL}/reset-password/${resetToken}`;
    await sendEmail({
        email: user.email,
        subject: '🔐 BloomWell – Password Reset',
        html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:40px;background:#fff8f9;border-radius:16px;">
      <h1 style="color:#e8547a;text-align:center;">🌸 BloomWell</h1>
      <h2 style="color:#2d1b2e;">Reset Your Password</h2>
      <p style="color:#6b3a5a;">Click the button below to reset your password. This link expires in 10 minutes.</p>
      <div style="text-align:center;margin:32px 0;">
        <a href="${resetUrl}" style="background:linear-gradient(135deg,#e8547a,#c2185b);color:white;padding:14px 32px;border-radius:50px;text-decoration:none;font-weight:600;">Reset Password</a>
      </div>
    </div>`,
    });
};

module.exports.sendEmail = sendEmail;