import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

const TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
];

function getTodayDateInput() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function BookAppointmentPage() {
  const [doctors, setDoctors] = useState([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(getTodayDateInput());
  const [timeSlot, setTimeSlot] = useState('09:00');
  const [visitType, setVisitType] = useState('in-person');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedNo, setBookedNo] = useState('');

  const { token, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const fetchDoctors = async () => {
      try {
        const res = await axios.get(`${API_URL}/doctors`);
        if (!active) return;
        const list = res.data?.data || [];
        setDoctors(list);
        const firstAvailable = list.find((doc) => doc.isAvailable);
        if (firstAvailable) {
          setDoctorId(firstAvailable._id);
        } else if (list.length > 0) {
          setDoctorId(list[0]._id);
        }
      } catch {
        if (active) {
          setError('Unable to load doctors list. Please refresh the page.');
        }
      } finally {
        if (active) setDoctorsLoading(false);
      }
    };

    fetchDoctors();
    return () => {
      active = false;
    };
  }, []);

  // Derive payable fee during render — never stored in a separate state variable
  const selectedDoctor = doctors.find((doc) => doc._id === doctorId);
  const payableFee = selectedDoctor
    ? visitType === 'video'
      ? Math.round(selectedDoctor.consultationFee * 0.8)
      : selectedDoctor.consultationFee
    : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedNo('');
    setSubmitting(true);

    try {
      const res = await axios.post(
        `${API_URL}/appointments`,
        { doctorId, date, timeSlot, visitType },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      setBookedNo(res.data?.data?.appointmentNo || 'Confirmed');
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setError(
        err.response?.data?.message ||
          'Failed to book appointment. Please check your selection.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Book an Appointment</h1>
          <p className="page-subtitle">
            Select a specialist, slot, and visit mode (20% discount on video visits)
          </p>
        </div>
      </div>

      <div className="card" style={{ maxWidth: '580px' }}>
        {error && <div className="alert alert-error">{error}</div>}
        {bookedNo && (
          <div className="alert alert-success">
            Appointment booked successfully! Your Appointment No:{' '}
            <strong>{bookedNo}</strong>
          </div>
        )}

        {doctorsLoading ? (
          <div className="loading-state">Loading available doctors...</div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="doctor">
                Select Doctor
              </label>
              <select
                id="doctor"
                className="form-select"
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                required
              >
                <option value="" disabled>
                  -- Choose a doctor --
                </option>
                {doctors.map((doc) => (
                  <option key={doc._id} value={doc._id}>
                    {doc.name} — {doc.specialization} (₹{doc.consultationFee})
                    {!doc.isAvailable ? ' [Unavailable]' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="date">
                Appointment Date
              </label>
              <input
                id="date"
                type="date"
                className="form-input"
                value={date}
                min={getTodayDateInput()}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="timeSlot">
                Time Slot
              </label>
              <select
                id="timeSlot"
                className="form-select"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                required
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <span className="form-label">Visit Type</span>
              <div className="radio-group">
                <label className="radio-option">
                  <input
                    type="radio"
                    name="visitType"
                    value="in-person"
                    checked={visitType === 'in-person'}
                    onChange={(e) => setVisitType(e.target.value)}
                  />
                  In-Person (100%)
                </label>
                <label className="radio-option">
                  <input
                    type="radio"
                    name="visitType"
                    value="video"
                    checked={visitType === 'video'}
                    onChange={(e) => setVisitType(e.target.value)}
                  />
                  Video (80% fee)
                </label>
              </div>
            </div>

            <div className="fee-banner">
              Payable fee: ₹{payableFee !== null ? payableFee : '—'}
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || !doctorId}
              style={{ width: '100%' }}
            >
              {submitting ? 'Booking...' : 'Confirm Appointment'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
