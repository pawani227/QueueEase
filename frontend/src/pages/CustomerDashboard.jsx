import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:5000/api/queue';

const CustomerDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const todayDate = new Date().toISOString().split('T')[0];

  const [centers, setCenters] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedCenter, setSelectedCenter] = useState(null);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [date, setDate] = useState(todayDate);
  const [timeSlot, setTimeSlot] = useState('');
  const [notes, setNotes] = useState('');

  const [myAppointments, setMyAppointments] = useState([]);
  const [bookingMsg, setBookingMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Reschedule States
  const [reschedulingId, setReschedulingId] = useState(null);
  const [rescheduleData, setRescheduleData] = useState({
    date: '',
    timeSlot: '',
    notes: '',
  });
  const [rescheduleSuccess, setRescheduleSuccess] = useState('');
  const [rescheduleError, setRescheduleError] = useState('');

  const getHeaders = () => {
    let token = localStorage.getItem('token');
    if (!token) {
      const savedUser = JSON.parse(localStorage.getItem('user') || '{}');
      token = savedUser?.token || '';
    }
    return { Authorization: `Bearer ${token}` };
  };

  const fetchCenters = async (searchQuery = '') => {
    try {
      const res = await axios.get(`${API_URL}/centers?search=${searchQuery}`);
      setCenters(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchMyAppointments = async () => {
    try {
      const res = await axios.get(`${API_URL}/my-appointments`, { headers: getHeaders() });
      setMyAppointments(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchCenters();
    fetchMyAppointments();

    const interval = setInterval(fetchMyAppointments, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleSearch = (e) => {
    const val = e.target.value;
    setSearch(val);
    fetchCenters(val);
  };

  const handleBook = async (e) => {
    e.preventDefault();
    setBookingMsg('');
    setErrorMsg('');

    if (!selectedCenter || !selectedDoctor || !date || !timeSlot) {
      setErrorMsg('Please select a medical center, doctor/service, date, and time slot.');
      return;
    }

    try {
      const res = await axios.post(
        `${API_URL}/appointments`,
        {
          centerId: selectedCenter._id,
          doctorName: selectedDoctor.doctorName,
          specialty: selectedDoctor.specialty,
          date,
          timeSlot,
          notes,
        },
        { headers: getHeaders() }
      );

      setBookingMsg(res.data.message);
      setTimeSlot('');
      setNotes('');
      fetchMyAppointments();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Booking failed. Please try again.');
    }
  };

  const getSlotsForAppointment = (appt) => {
    const centerDocs =
      appt.center?.doctors ||
      centers.find((c) => c._id === appt.center?._id)?.doctors ||
      [];
    const matchedDoc = centerDocs.find((d) => d.doctorName === appt.doctorName);
    if (matchedDoc && matchedDoc.availableSlots?.length > 0) {
      return matchedDoc.availableSlots;
    }
    return [appt.timeSlot, '09:00 AM', '11:00 AM', '02:00 PM'].filter(
      (v, i, a) => v && a.indexOf(v) === i
    );
  };

  const openRescheduleForm = (appt) => {
    setRescheduleError('');
    setRescheduleSuccess('');
    setReschedulingId(appt._id);
    setRescheduleData({
      date: appt.date,
      timeSlot: appt.timeSlot,
      notes: appt.notes || '',
    });
  };

  const handleSaveReschedule = async (apptId) => {
    setRescheduleError('');
    setRescheduleSuccess('');

    if (!rescheduleData.date || !rescheduleData.timeSlot) {
      setRescheduleError('Please select both a date and a time slot.');
      return;
    }

    try {
      const res = await axios.put(
        `${API_URL}/appointments/${apptId}/reschedule`,
        rescheduleData,
        { headers: getHeaders() }
      );
      setReschedulingId(null);
      setRescheduleSuccess(res.data.message);
      fetchMyAppointments();
    } catch (err) {
      setRescheduleError(err.response?.data?.message || 'Failed to reschedule appointment.');
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return;
    try {
      await axios.patch(`${API_URL}/appointments/${id}/cancel`, {}, { headers: getHeaders() });
      fetchMyAppointments();
    } catch (err) {
      alert('Failed to cancel appointment.');
    }
  };

  const handleLogout = () => {
    if (logout) logout();
    localStorage.clear();
    navigate('/login');
  };

  return (
    <div className="dashboard-container">
            <header className="top-bar">
        <div>
          <h1>QueueEase Medical Portal</h1>
          <span>
            Welcome, {JSON.parse(localStorage.getItem('user') || '{}')?.name || user?.name || 'Patient'} (Customer)
          </span>
        </div>
        <div className="action-btns">
          <button
            type="button"
            className="btn-outline-sm"
            style={{ background: '#ffffff', color: '#00778b', fontWeight: 600 }}
            onClick={() => navigate('/profile')}
          >
            👤 My Profile
          </button>
          <button className="btn-danger-sm" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <div className="dashboard-grid">
        {/* Left Column: Appointment Booking Steps */}
        <div className="panel-card">
          <h3>1. Search Medical Center</h3>
          <input
            type="text"
            className="search-input"
            placeholder="Search by city, hospital, doctor, or service (e.g. Colombo, Kandy, Dental, OPD)..."
            value={search}
            onChange={handleSearch}
          />

          <div className="center-list">
            {centers.map((c) => (
              <div
                key={c._id}
                className={`select-item ${selectedCenter?._id === c._id ? 'active-item' : ''}`}
                onClick={() => {
                  setSelectedCenter(c);
                  setSelectedDoctor(null);
                  setTimeSlot('');
                  setBookingMsg('');
                }}
              >
                <strong>{c.name}</strong> — <span className="city-tag">{c.city}</span>
                <div className="sub-text">
                  {c.address} | 📞 {c.phone}
                </div>
              </div>
            ))}
          </div>

          {selectedCenter && (
            <div className="step-section">
              <h3>2. Select Doctor or Service ({selectedCenter.name})</h3>
              <div className="doctor-grid">
                {selectedCenter.doctors.map((doc, idx) => (
                  <div
                    key={idx}
                    className={`select-item ${
                      selectedDoctor?.doctorName === doc.doctorName ? 'active-item' : ''
                    }`}
                    onClick={() => {
                      setSelectedDoctor(doc);
                      setTimeSlot('');
                    }}
                  >
                    <strong>{doc.doctorName}</strong>
                    <div className="sub-text">{doc.specialty}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {selectedDoctor && (
            <form onSubmit={handleBook} className="step-section">
              <h3>3. Select Date & Time</h3>

              <label className="field-label">Appointment Date:</label>
              <input
                type="date"
                min={todayDate}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />

              <label className="field-label">Available Time Slots:</label>
              <div className="slot-grid">
                {selectedDoctor.availableSlots.map((slot, i) => (
                  <button
                    type="button"
                    key={i}
                    className={`slot-btn ${timeSlot === slot ? 'slot-active' : ''}`}
                    onClick={() => setTimeSlot(slot)}
                  >
                    {slot}
                  </button>
                ))}
              </div>

              <label className="field-label">Additional Notes (Optional):</label>
              <input
                type="text"
                placeholder="Symptoms or special requests..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />

              {errorMsg && <div className="alert-error">{errorMsg}</div>}
              {bookingMsg && <div className="alert-success">🎉 {bookingMsg}</div>}

              <button type="submit" className="btn-book">
                Confirm Appointment & Get Queue Number
              </button>
            </form>
          )}
        </div>

        {/* Right Column: Live Queue Status & Fair Reschedule */}
        <div className="panel-card">
          <div className="flex-between">
            <h3>📡 My Live Queue Status</h3>
            <button className="btn-outline-sm" onClick={fetchMyAppointments}>
              🔄 Refresh
            </button>
          </div>
          <p className="sub-text" style={{ marginTop: '4px', marginBottom: '15px' }}>
            Automatically updates every 5 seconds (Auto-Shifting Smart Queue).
          </p>

          {rescheduleSuccess && (
            <div className="alert-success" style={{ marginBottom: '15px' }}>
              ✅ {rescheduleSuccess}
            </div>
          )}

          {myAppointments.length === 0 ? (
            <div className="empty-box">No appointments booked yet.</div>
          ) : (
            <div className="queue-cards-list">
              {myAppointments.map((appt) => {
                const slots = getSlotsForAppointment(appt);

                return (
                  <div key={appt._id} className={`queue-ticket status-border-${appt.status}`}>
                    <div className="flex-between">
                      <div>
                        <h4>
                          {appt.center?.name} ({appt.center?.city})
                        </h4>
                        <div className="sub-text">
                          <strong>{appt.doctorName}</strong> • {appt.specialty}
                        </div>
                        <div className="sub-text">
                          📅 {appt.date} | ⏰ Session: <strong>{appt.timeSlot}</strong>
                        </div>
                        {appt.notes && <div className="sub-text">📝 Notes: {appt.notes}</div>}
                      </div>
                      <span className={`status-pill pill-${appt.status}`}>
                        {appt.status === 'in-progress'
                          ? '🟢 YOUR TURN NOW!'
                          : appt.status.toUpperCase()}
                      </span>
                    </div>

                    <div className="token-stats">
                      <div className="stat-box highlight-token">
                        <span>{appt.status === 'cancelled' ? 'Token Status' : 'Your Token'}</span>
                        <strong
                          style={
                            appt.status === 'cancelled'
                              ? { fontSize: '16px', color: '#dc2626' }
                              : {}
                          }
                        >
                          {appt.status === 'cancelled'
                            ? 'Released'
                            : `#${String(appt.queueNumber).padStart(2, '0')}`}
                        </strong>
                      </div>

                      {appt.status !== 'cancelled' && (
                        <div className="stat-box">
                          <span>Now Serving</span>
                          <strong>
                            {appt.currentServingNumber > 0
                              ? `#${String(appt.currentServingNumber).padStart(2, '0')}`
                              : 'Not Started'}
                          </strong>
                        </div>
                      )}

                      {appt.status === 'waiting' && (
                        <div className="stat-box">
                          <span>Patients Ahead</span>
                          <strong>
                            {appt.peopleAhead} (~{appt.estimatedWaitMinutes}m)
                          </strong>
                        </div>
                      )}
                    </div>

                    {appt.status === 'waiting' && (
                      <>
                        {reschedulingId === appt._id ? (
                          <div
                            style={{
                              marginTop: '14px',
                              padding: '14px',
                              background: '#f0f9ff',
                              border: '1.5px solid #7dd3fc',
                              borderRadius: '10px',
                            }}
                          >
                            <strong
                              style={{
                                display: 'block',
                                color: '#0369a1',
                                marginBottom: '6px',
                                fontSize: '14px',
                              }}
                            >
                              📅 Reschedule Appointment
                            </strong>

                            <div
                              style={{
                                fontSize: '12px',
                                color: '#0c4a6e',
                                background: '#e0f2fe',
                                padding: '8px 10px',
                                borderRadius: '6px',
                                marginBottom: '10px',
                              }}
                            >
                              ℹ️ Fair Queue Policy: Changing your date or time slot will assign a
                              new token number at the end of that session&apos;s queue.
                            </div>

                            <label className="field-label">Select New Date:</label>
                            <input
                              type="date"
                              min={todayDate}
                              value={rescheduleData.date}
                              onChange={(e) =>
                                setRescheduleData({ ...rescheduleData, date: e.target.value })
                              }
                              style={{ marginBottom: '10px', background: '#fff' }}
                            />

                            <label className="field-label">Select New Time Slot:</label>
                            <div className="slot-grid" style={{ marginBottom: '10px' }}>
                              {slots.map((s, idx) => (
                                <button
                                  type="button"
                                  key={idx}
                                  className={`slot-btn ${
                                    rescheduleData.timeSlot === s ? 'slot-active' : ''
                                  }`}
                                  onClick={() =>
                                    setRescheduleData({ ...rescheduleData, timeSlot: s })
                                  }
                                >
                                  {s}
                                </button>
                              ))}
                            </div>

                            <label className="field-label">Update Notes (Optional):</label>
                            <input
                              type="text"
                              placeholder="Update symptoms or notes..."
                              value={rescheduleData.notes}
                              onChange={(e) =>
                                setRescheduleData({ ...rescheduleData, notes: e.target.value })
                              }
                              style={{ marginBottom: '10px', background: '#fff' }}
                            />

                            {rescheduleError && (
                              <div className="alert-error" style={{ marginBottom: '10px' }}>
                                {rescheduleError}
                              </div>
                            )}

                            <div className="action-btns">
                              <button
                                type="button"
                                className="btn-outline-sm"
                                style={{
                                  background: '#00778b',
                                  color: '#fff',
                                  borderColor: '#00778b',
                                  flex: 1,
                                  padding: '9px',
                                }}
                                onClick={() => handleSaveReschedule(appt._id)}
                              >
                                💾 Save New Schedule
                              </button>
                              <button
                                type="button"
                                className="btn-outline-sm"
                                style={{ padding: '9px 14px' }}
                                onClick={() => setReschedulingId(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: '1fr 1fr',
                              gap: '10px',
                              marginTop: '12px',
                            }}
                          >
                            <button
                              type="button"
                              className="btn-outline-sm"
                              style={{ width: '100%', padding: '8px', fontWeight: 600 }}
                              onClick={() => openRescheduleForm(appt)}
                            >
                              📅 Reschedule
                            </button>
                            <button
                              type="button"
                              className="btn-cancel-link"
                              style={{ marginTop: 0, width: '100%' }}
                              onClick={() => handleCancel(appt._id)}
                            >
                              ✕ Cancel Appointment
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CustomerDashboard;