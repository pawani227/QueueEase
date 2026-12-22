import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:5000/api/queue';

const ProviderDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [centers, setCenters] = useState([]);
  const [centerId, setCenterId] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [timeSlot, setTimeSlot] = useState('');
  const [ticketSearch, setTicketSearch] = useState('');
  const [queue, setQueue] = useState([]);
  const [msg, setMsg] = useState('');

  const getHeaders = () => {
    let token = localStorage.getItem('token');
    if (!token) {
      const savedUser = JSON.parse(localStorage.getItem('user') || '{}');
      token = savedUser?.token || '';
    }
    return { Authorization: `Bearer ${token}` };
  };

  const getTicketRef = (id) => `QE-${String(id || '').slice(-6).toUpperCase()}`;

  useEffect(() => {
    axios.get(`${API_URL}/centers`).then((res) => {
      setCenters(res.data);
      if (res.data.length > 0) {
        setCenterId(res.data[0]._id);
        if (res.data[0].doctors.length > 0) {
          setDoctorName(res.data[0].doctors[0].doctorName);
        }
      }
    });
  }, []);

  const fetchQueue = async () => {
    try {
      const res = await axios.get(`${API_URL}/provider-queue`, {
        params: { centerId, doctorName, date, timeSlot },
        headers: getHeaders(),
      });
      setQueue(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchQueue();
  }, [centerId, doctorName, date, timeSlot]);

  const selectedCenterObj = centers.find((c) => c._id === centerId);
  const selectedDoctorObj = selectedCenterObj?.doctors.find((d) => d.doctorName === doctorName);

  const handleCallNext = async () => {
    try {
      const res = await axios.post(
        `${API_URL}/call-next`,
        { centerId, doctorName, date, timeSlot },
        { headers: getHeaders() }
      );
      setMsg(res.data.message);
      fetchQueue();
    } catch (err) {
      alert(err.response?.data?.message || 'Error calling next patient');
    }
  };

  const updateStatus = async (id, status) => {
    await axios.patch(
      `${API_URL}/appointments/${id}/status`,
      { status },
      { headers: getHeaders() }
    );
    fetchQueue();
  };

  const handleLogout = () => {
    if (logout) logout();
    localStorage.clear();
    navigate('/login');
  };

  // Filter queue by Ticket Reference (QE-XXXXXX) or Patient Name
  const filteredQueue = queue.filter((item) => {
    if (!ticketSearch.trim()) return true;
    const q = ticketSearch.toLowerCase();
    const ref = getTicketRef(item._id).toLowerCase();
    const patientName = (item.customer?.name || '').toLowerCase();
    return ref.includes(q) || patientName.includes(q);
  });

  return (
    <div className="dashboard-container">
      <header className="top-bar">
        <div>
          <h1>QueueEase — Doctor / Staff Queue Control</h1>
          <span>
            Logged in as:{' '}
            {JSON.parse(localStorage.getItem('user') || '{}')?.name ||
              user?.name ||
              'Service Provider'}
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

      <div className="panel-card" style={{ marginBottom: '20px' }}>
        <h3>Select Active Clinic Queue</h3>
        <div className="filter-row">
          <div>
            <label className="field-label">Medical Center:</label>
            <select
              value={centerId}
              onChange={(e) => {
                setCenterId(e.target.value);
                const found = centers.find((c) => c._id === e.target.value);
                setDoctorName(found?.doctors[0]?.doctorName || '');
                setTimeSlot('');
              }}
            >
              {centers.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.city})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="field-label">Doctor / Service:</label>
            <select
              value={doctorName}
              onChange={(e) => {
                setDoctorName(e.target.value);
                setTimeSlot('');
              }}
            >
              {selectedCenterObj?.doctors.map((d, i) => (
                <option key={i} value={d.doctorName}>
                  {d.doctorName} ({d.specialty})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="field-label">Queue Date:</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>

          <div>
            <label className="field-label">Session / Time Slot:</label>
            <select value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)}>
              <option value="">All Time Slots</option>
              {(selectedDoctorObj?.availableSlots || []).map((slot, idx) => (
                <option key={idx} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button className="btn-call-next" onClick={handleCallNext}>
          🔔 Call Next Patient {timeSlot ? `(${timeSlot} Session)` : ''}
        </button>
        {msg && (
          <div className="alert-success" style={{ marginTop: '12px' }}>
            {msg}
          </div>
        )}
      </div>

      <div className="panel-card">
        <div className="flex-between" style={{ flexWrap: 'wrap', marginBottom: '12px' }}>
          <h3 style={{ margin: 0 }}>Patient Queue List ({filteredQueue.length})</h3>
          <input
            type="text"
            placeholder="🔍 Verify E-Ticket Ref (e.g. QE-...) or Patient Name"
            value={ticketSearch}
            onChange={(e) => setTicketSearch(e.target.value)}
            style={{ maxWidth: '340px' }}
          />
        </div>

        {filteredQueue.length === 0 ? (
          <div className="empty-box">No matching patients found in this queue.</div>
        ) : (
          <div className="queue-cards-list">
            {filteredQueue.map((item) => (
              <div key={item._id} className={`queue-ticket status-border-${item.status}`}>
                <div className="flex-between">
                  <div>
                    <h4>
                      {item.status === 'cancelled'
                        ? 'Cancelled Booking'
                        : `Token #${String(item.queueNumber).padStart(2, '0')}`}{' '}
                      — {item.customer?.name || 'Patient'}
                    </h4>
                    <div className="sub-text">
                      🎫 Ref: <strong>{getTicketRef(item._id)}</strong> | ⏰ Session:{' '}
                      <strong>{item.timeSlot}</strong> | 📅 {item.date} | 📞{' '}
                      {item.customer?.phone || 'N/A'}
                    </div>
                    {item.notes && <div className="sub-text">📝 Notes: {item.notes}</div>}
                  </div>

                  <div className="action-btns">
                    <span className={`status-pill pill-${item.status}`}>
                      {item.status.toUpperCase()}
                    </span>
                    {item.status === 'waiting' && (
                      <button
                        className="btn-outline-sm"
                        onClick={() => updateStatus(item._id, 'in-progress')}
                      >
                        Start Now
                      </button>
                    )}
                    {item.status === 'in-progress' && (
                      <button
                        className="btn-outline-sm"
                        onClick={() => updateStatus(item._id, 'completed')}
                      >
                        Mark Completed
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProviderDashboard;