import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

const NEXT_STATUS_LABEL = {
  booked: 'Check In',
  'checked-in': 'Start Consultation',
  'in-consultation': 'Complete Visit',
};

export default function DoctorPanel() {
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const { token, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const loadDoctorWorkspace = async () => {
      setLoading(true);
      try {
        const [apptsRes, docsRes] = await Promise.all([
          axios.get(`${API_URL}/appointments`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          axios.get(`${API_URL}/doctors`),
        ]);
        if (!active) return;
        setAppointments(apptsRes.data?.data || []);
        setDoctors(docsRes.data?.data || []);
      } catch (err) {
        if (!active) return;
        if (err.response?.status === 401) {
          logout();
          navigate('/');
          return;
        }
        setError('Unable to load doctor schedule.');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDoctorWorkspace();
    return () => {
      active = false;
    };
  }, [token, logout, navigate]);

  const handleAdvanceStatus = async (appointmentId) => {
    setError('');
    setMessage('');
    try {
      const res = await axios.patch(
        `${API_URL}/appointments/${appointmentId}/status`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updated = res.data?.data;
      if (updated) {
        setAppointments((prev) =>
          prev.map((a) => (a._id === updated._id ? updated : a))
        );
        setMessage(res.data?.message || 'Status updated.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update status.');
    }
  };

  const handleToggleAvailability = async (doctorId) => {
    setError('');
    setMessage('');
    try {
      const res = await axios.patch(
        `${API_URL}/doctors/${doctorId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updatedDoc = res.data?.data;
      if (updatedDoc) {
        setDoctors((prev) =>
          prev.map((d) => (d._id === updatedDoc._id ? updatedDoc : d))
        );
        setMessage(res.data?.message || 'Availability updated.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to toggle availability.');
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Doctor Consultation Panel</h1>
          <p className="page-subtitle">
            Manage clinic queue status transitions (booked → checked-in → in-consultation → completed)
          </p>
        </div>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ fontSize: '1.15rem', marginBottom: '0.75rem' }}>
          Doctor Availability & Cache Controls
        </h2>
        <div className="appointments-grid">
          {doctors.map((doc) => (
            <div key={doc._id} className="appointment-card">
              <div className="appointment-doctor">{doc.name}</div>
              <div style={{ color: '#64748b', fontSize: '0.9rem' }}>
                {doc.specialization} · ₹{doc.consultationFee}
              </div>
              <div className="appointment-footer">
                <span>
                  Status:{' '}
                  <strong>{doc.isAvailable ? 'Available' : 'Unavailable'}</strong>
                </span>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => handleToggleAvailability(doc._id)}
                >
                  Toggle
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h2 style={{ fontSize: '1.15rem', marginBottom: '0.75rem' }}>
          Patient Visit Status Updates
        </h2>
        {loading ? (
          <div className="loading-state">Loading appointment queue...</div>
        ) : appointments.length === 0 ? (
          <div className="empty-state">
            No appointments scheduled yet. Status update controls appear here as patients book slots.
          </div>
        ) : (
          <div className="appointments-grid">
            {appointments.map((appt) => {
              const nextAction = NEXT_STATUS_LABEL[appt.status];
              return (
                <div key={appt._id} className="appointment-card">
                  <div className="appointment-card-header">
                    <span className="appointment-no">#{appt.appointmentNo}</span>
                    <span className="status-pill">{appt.status}</span>
                  </div>
                  <div className="appointment-doctor">
                    {appt.patientId?.name || 'Patient'}
                  </div>
                  <div className="appointment-meta">
                    <div>Doctor: {appt.doctorId?.name || 'Doctor'}</div>
                    <div>Slot: {appt.timeSlot}</div>
                    <div>Mode: {appt.visitType}</div>
                    <div>Fee: ₹{appt.fee}</div>
                  </div>
                  {nextAction && (
                    <div className="appointment-footer">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => handleAdvanceStatus(appt._id)}
                      >
                        {nextAction}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
