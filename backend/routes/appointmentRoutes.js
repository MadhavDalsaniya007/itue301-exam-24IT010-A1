const express = require('express');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');
const appointmentEvents = require('../events/appointmentEvents');

const router = express.Router();

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

const generateAppointmentNo = () => {
  const randomDigits = Math.floor(100 + Math.random() * 900);
  return `MS${Date.now()}${randomDigits}`;
};

const computeConsultationFee = (consultationFee, visitType) => {
  return visitType === 'video'
    ? Math.round(consultationFee * 0.8)
    : consultationFee;
};

// POST /api/v1/appointments — Patient books an appointment
router.post(
  '/',
  authGuard,
  authorize('patient'),
  validateAppointment,
  async (req, res, next) => {
    try {
      const { doctorId, timeSlot } = req.body;
      const appointmentDate = req.normalizedDate;
      const visitType = req.resolvedVisitType;

      const doctor = await Doctor.findById(doctorId);
      if (!doctor) {
        return res.status(400).json({
          success: false,
          message: 'Selected doctor does not exist.',
        });
      }

      if (!doctor.isAvailable) {
        return res.status(400).json({
          success: false,
          message: `${doctor.name} is currently not available for appointments.`,
        });
      }

      const existingBooking = await Appointment.findOne({
        doctorId,
        date: appointmentDate,
        timeSlot,
        status: { $ne: 'cancelled' },
      });

      if (existingBooking) {
        return res.status(409).json({
          success: false,
          message: `Slot ${timeSlot} is already booked for ${doctor.name} on this date.`,
        });
      }

      // Fee is always computed on the server, ignoring any fee sent by the client
      const fee = computeConsultationFee(doctor.consultationFee, visitType);

      const appointment = await Appointment.create({
        appointmentNo: generateAppointmentNo(),
        patientId: req.user.id,
        doctorId: doctor._id,
        date: appointmentDate,
        timeSlot,
        visitType,
        fee,
        status: 'booked',
      });

      const populated = await Appointment.findById(appointment._id).populate(
        'doctorId',
        'name specialization'
      );

      // Fire-and-forget asynchronous reminder event; response does not wait for listener
      appointmentEvents.emit('appointment-booked', {
        appointmentNo: populated.appointmentNo,
        doctorName: doctor.name,
        date: populated.date,
        timeSlot: populated.timeSlot,
      });

      return res.status(201).json({
        success: true,
        message: 'Appointment booked successfully.',
        data: populated,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/v1/appointments/my — Patient's own appointments, newest first
router.get('/my', authGuard, authorize('patient'), async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      count: appointments.length,
      data: appointments,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/appointments — Doctor views clinic appointments for status updates
router.get('/', authGuard, authorize('doctor'), async (req, res, next) => {
  try {
    const appointments = await Appointment.find()
      .sort({ date: -1, timeSlot: 1 })
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name email phone');

    return res.status(200).json({
      success: true,
      count: appointments.length,
      data: appointments,
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/v1/appointments/:id/cancel — Owner-only cancellation when status === 'booked'
router.patch('/:id/cancel', authGuard, async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own appointments.',
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an appointment with status '${appointment.status}'.`,
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();

    const populated = await Appointment.findById(appointment._id).populate(
      'doctorId',
      'name specialization'
    );

    return res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully.',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/v1/appointments/:id/status — Doctor advances appointment forward-only
router.patch(
  '/:id/status',
  authGuard,
  authorize('doctor'),
  async (req, res, next) => {
    try {
      const appointment = await Appointment.findById(req.params.id);
      if (!appointment) {
        return res.status(404).json({
          success: false,
          message: 'Appointment not found.',
        });
      }

      const expectedNext = NEXT_STATUS[appointment.status];
      if (!expectedNext) {
        return res.status(400).json({
          success: false,
          message: `Cannot advance status from '${appointment.status}'.`,
        });
      }

      if (req.body?.status && req.body.status !== expectedNext) {
        return res.status(400).json({
          success: false,
          message: `Invalid transition from '${appointment.status}' to '${req.body.status}'. Next allowed status is '${expectedNext}'.`,
        });
      }

      appointment.status = expectedNext;
      await appointment.save();

      const populated = await Appointment.findById(appointment._id)
        .populate('doctorId', 'name specialization')
        .populate('patientId', 'name email phone');

      return res.status(200).json({
        success: true,
        message: `Appointment status updated to '${expectedNext}'.`,
        data: populated,
      });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
