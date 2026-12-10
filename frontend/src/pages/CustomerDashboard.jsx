import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:5000/api/queue';

const CustomerDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [centers, setCenters] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedCenter, setSelectedCenter] = useState(null);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [timeSlot, setTimeSlot] = useState('');
  const [notes, setNotes] = useState('');

  const [myAppointments, setMyAppointments] = useState([]);
  const [bookingMsg, setBookingMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const getHeaders = () => {
    let token = localStorage.getItem('token');
    if (!token) {
      const savedUser = JSON.parse(localStorage.getItem('user') || '{}');
      token = savedUser?.token || '';
    }
    return { Authorization: `Bearer ${token}` };
  };

  // Fetch & Search Medical Centers
  const fetchCenters = async (searchQuery = '') => {
    try {
      const res = await axios.get(`${API_URL}/centers?search=${searchQuery}`);
      setCenters(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  // Fetch Customer's Live Queue Status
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

    // Auto-refresh live queue status every 5 seconds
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
      {/* Top Navigation Bar */}
      <header className="top-bar">
        <div>
          <h1>QueueEase Medical Portal</h1>
          <span>Welcome, {user?.name || 'Patient'} (Customer)</span>
        </div>
        <button className="btn-danger-sm" onClick={handleLogout}>
          Logout
        </button>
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

          {/* Step 2: Select Doctor or Service */}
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

          {/* Step 3: Select Date & Time Slot */}
          {selectedDoctor && (
            <form onSubmit={handleBook} className="step-section">
              <h3>3. Select Date & Time</h3>

              <label className="field-label">Appointment Date:</label>
              <input
                type="date"
                min={new Date().toISOString().split('T')[0]}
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

        {/* Right Column: Live Queue Status */}
        <div className="panel-card">
          <div className="flex-between">
            <h3>📡 My Live Queue Status</h3>
            <button className="btn-outline-sm" onClick={fetchMyAppointments}>
              🔄 Refresh
            </button>
          </div>
          <p className="sub-text" style={{ marginTop: '4px', marginBottom: '15px' }}>
            Automatically updates every 5 seconds (Real-Time Queue Tracking).
          </p>

          {myAppointments.length === 0 ? (
            <div className="empty-box">No appointments booked yet.</div>
          ) : (
            <div className="queue-cards-list">
              {myAppointments.map((appt) => (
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
                        📅 {appt.date} | ⏰ {appt.timeSlot}
                      </div>
                    </div>
                    <span className={`status-pill pill-${appt.status}`}>
                      {appt.status === 'in-progress' ? '🟢 YOUR TURN NOW!' : appt.status.toUpperCase()}
                    </span>
                  </div>

                  {/* Queue Token Statistics */}
                  <div className="token-stats">
                    <div className="stat-box highlight-token">
                      <span>Your Token</span>
                      <strong>#{String(appt.queueNumber).padStart(2, '0')}</strong>
                    </div>

                    <div className="stat-box">
                      <span>Now Serving</span>
                      <strong>
                        {appt.currentServingNumber > 0
                          ? `#${String(appt.currentServingNumber).padStart(2, '0')}`
                          : 'Not Started'}
                      </strong>
                    </div>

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
                    <button className="btn-cancel-link" onClick={() => handleCancel(appt._id)}>
                      Cancel Appointment
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CustomerDashboard;