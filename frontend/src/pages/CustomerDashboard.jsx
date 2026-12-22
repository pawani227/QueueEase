import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:5000/api/queue';

const CustomerDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const todayDate = new Date().toISOString().split('T')[0];

  const [patientProfile, setPatientProfile] = useState(null);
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

  // QR E-Ticket Modal States
  const [ticketModalAppt, setTicketModalAppt] = useState(null);
  const [qrImageUrl, setQrImageUrl] = useState('');

  const getHeaders = () => {
    let token = localStorage.getItem('token');
    if (!token) {
      const savedUser = JSON.parse(localStorage.getItem('user') || '{}');
      token = savedUser?.token || '';
    }
    return { Authorization: `Bearer ${token}` };
  };

  const getTicketRef = (id) => `QE-${String(id || '').slice(-6).toUpperCase()}`;

  const getPatientDetails = () => {
    const stored = JSON.parse(localStorage.getItem('user') || '{}');
    return {
      name: patientProfile?.name || stored?.name || user?.name || 'Registered Patient',
      phone: patientProfile?.phone || stored?.phone || user?.phone || 'N/A',
      email: patientProfile?.email || stored?.email || user?.email || 'N/A',
    };
  };

  // Build Scannable QR Code Text Payload
  const buildQrPayload = (appt) => {
    const patient = getPatientDetails();
    const ticketRef = getTicketRef(appt._id);
    const tokenStr = `#${String(appt.queueNumber).padStart(2, '0')}`;

    return [
      '=== QUEUEEASE OFFICIAL E-TICKET ===',
      `Ticket Ref: ${ticketRef}`,
      `Queue Token: ${tokenStr}`,
      `Status: ${appt.status.toUpperCase()}`,
      `Patient: ${patient.name}`,
      `Phone: ${patient.phone}`,
      `Medical Center: ${appt.center?.name || 'Medical Center'} (${appt.center?.city || ''})`,
      `Doctor/Service: ${appt.doctorName} - ${appt.specialty}`,
      `Date: ${appt.date}`,
      `Session Time: ${appt.timeSlot}`,
      'Verified QueueEase Medical Pass',
    ].join('\n');
  };

  // Open In-App QR E-Ticket Modal
  const handleOpenTicketModal = async (appt) => {
    try {
      const qrPayload = buildQrPayload(appt);
      const dataUrl = await QRCode.toDataURL(qrPayload, {
        width: 240,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      setQrImageUrl(dataUrl);
      setTicketModalAppt(appt);
    } catch (err) {
      console.error('QR generation failed:', err);
      alert('Failed to generate QR code');
    }
  };

  // Generate & Download Official PDF Receipt with Embedded QR Code
  const handleDownloadPdfTicket = async (appt) => {
    try {
      const patient = getPatientDetails();
      const ticketRef = getTicketRef(appt._id);
      const tokenStr = `#${String(appt.queueNumber).padStart(2, '0')}`;
      const qrPayload = buildQrPayload(appt);

      const qrDataUrl = await QRCode.toDataURL(qrPayload, {
        width: 300,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      });

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      // 1. Top Medical Header Banner
      doc.setFillColor(0, 119, 139);
      doc.rect(0, 0, 210, 38, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.text('QUEUEEASE MEDICAL PORTAL', 15, 18);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.text('Official Online Appointment & Queue Management E-Ticket', 15, 27);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(`Ref: ${ticketRef}`, 195, 18, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(`Status: ${appt.status.toUpperCase()}`, 195, 27, { align: 'right' });

      // 2. Highlighted Queue Token Banner Box
      doc.setFillColor(240, 249, 255);
      doc.setDrawColor(125, 211, 252);
      doc.roundedRect(15, 46, 180, 30, 3, 3, 'FD');

      doc.setTextColor(3, 105, 161);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('ASSIGNED QUEUE TOKEN', 22, 56);
      doc.setFontSize(26);
      doc.text(tokenStr, 22, 69);

      doc.setTextColor(15, 23, 42);
      doc.setFontSize(11);
      doc.text(`Appointment Date: ${appt.date}`, 90, 57);
      doc.text(`Session Time: ${appt.timeSlot}`, 90, 67);

      // 3. Left Column: Patient, Hospital & Consultation Details
      let y = 90;

      doc.setTextColor(0, 119, 139);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text('Patient Information', 15, y);
      doc.setDrawColor(203, 213, 225);
      doc.line(15, y + 2, 125, y + 2);

      y += 10;
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('Full Name:', 15, y);
      doc.setFont('helvetica', 'normal');
      doc.text(String(patient.name), 48, y);

      y += 8;
      doc.setFont('helvetica', 'bold');
      doc.text('Phone No:', 15, y);
      doc.setFont('helvetica', 'normal');
      doc.text(String(patient.phone), 48, y);

      y += 8;
      doc.setFont('helvetica', 'bold');
      doc.text('Email:', 15, y);
      doc.setFont('helvetica', 'normal');
      doc.text(String(patient.email), 48, y);

      y += 14;
      doc.setTextColor(0, 119, 139);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text('Medical Center & Consultation Details', 15, y);
      doc.line(15, y + 2, 125, y + 2);

      y += 10;
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('Center:', 15, y);
      doc.setFont('helvetica', 'normal');
      doc.text(`${appt.center?.name || 'Medical Center'} (${appt.center?.city || ''})`, 48, y);

      y += 8;
      doc.setFont('helvetica', 'bold');
      doc.text('Address:', 15, y);
      doc.setFont('helvetica', 'normal');
      const wrappedAddr = doc.splitTextToSize(String(appt.center?.address || 'N/A'), 76);
      doc.text(wrappedAddr, 48, y);
      y += wrappedAddr.length * 6 + 2;

      doc.setFont('helvetica', 'bold');
      doc.text('Center Tel:', 15, y);
      doc.setFont('helvetica', 'normal');
      doc.text(String(appt.center?.phone || 'N/A'), 48, y);

      y += 8;
      doc.setFont('helvetica', 'bold');
      doc.text('Doctor:', 15, y);
      doc.setFont('helvetica', 'normal');
      doc.text(String(appt.doctorName), 48, y);

      y += 8;
      doc.setFont('helvetica', 'bold');
      doc.text('Specialty:', 15, y);
      doc.setFont('helvetica', 'normal');
      doc.text(String(appt.specialty), 48, y);

      if (appt.notes) {
        y += 8;
        doc.setFont('helvetica', 'bold');
        doc.text('Notes:', 15, y);
        doc.setFont('helvetica', 'normal');
        const wrappedNotes = doc.splitTextToSize(String(appt.notes), 76);
        doc.text(wrappedNotes, 48, y);
      }

      // 4. Right Column: QR Code Verification Box
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(135, 84, 60, 74, 3, 3, 'FD');

      doc.addImage(qrDataUrl, 'PNG', 142, 89, 46, 46);

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text('SCAN QR TO VERIFY', 165, 143, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(ticketRef, 165, 150, { align: 'center' });

      // 5. Important Patient Guidelines Box
      const guideY = Math.max(y + 18, 176);
      doc.setDrawColor(203, 213, 225);
      doc.line(15, guideY, 195, guideY);

      doc.setTextColor(0, 119, 139);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('Important Patient Instructions:', 15, guideY + 10);

      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(
        '1. Track your real-time queue status online via QueueEase before leaving home.',
        15,
        guideY + 18
      );
      doc.text(
        '2. Please arrive at the medical center 10-15 minutes before your estimated turn.',
        15,
        guideY + 25
      );
      doc.text(
        '3. Present this PDF E-Ticket or QR Code (digital or printed) at the reception desk.',
        15,
        guideY + 32
      );

      // 6. Footer
      doc.setFontSize(9);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Generated by QueueEase Online Queue System on ${new Date().toLocaleString()}`,
        105,
        285,
        { align: 'center' }
      );

      doc.save(`QueueEase-Ticket-${ticketRef}-Token${String(appt.queueNumber).padStart(2, '0')}.pdf`);
    } catch (err) {
      console.error('PDF download error:', err);
      alert('Failed to download PDF receipt.');
    }
  };

  const fetchProfileInfo = async () => {
    try {
      const res = await axios.get(`${API_URL}/profile`, { headers: getHeaders() });
      setPatientProfile(res.data);
    } catch (err) {
      console.error(err);
    }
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
    fetchProfileInfo();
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

  const activePatient = getPatientDetails();

  return (
    <div className="dashboard-container">
      <header className="top-bar">
        <div>
          <h1>QueueEase Medical Portal</h1>
          <span>Welcome, {activePatient.name} (Customer)</span>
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

        {/* Right Column: Live Queue Status, QR E-Ticket & PDF Download */}
        <div className="panel-card">
          <div className="flex-between">
            <h3>📡 My Live Queue Status & E-Tickets</h3>
            <button className="btn-outline-sm" onClick={fetchMyAppointments}>
              🔄 Refresh
            </button>
          </div>
          <p className="sub-text" style={{ marginTop: '4px', marginBottom: '15px' }}>
            Automatically updates every 5 seconds. Download your QR E-Ticket PDF anytime.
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
                const ticketRef = getTicketRef(appt._id);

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
                          📅 {appt.date} | ⏰ Session: <strong>{appt.timeSlot}</strong> | 🎫{' '}
                          <strong>{ticketRef}</strong>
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

                    {/* Single Clean Button to Open QR E-Ticket Modal */}
                    {appt.status !== 'cancelled' && (
                      <div style={{ marginTop: '12px' }}>
                        <button
                          type="button"
                          className="btn-qr-ticket"
                          style={{ width: '100%', padding: '10px', fontSize: '14px' }}
                          onClick={() => handleOpenTicketModal(appt)}
                        >
                          🎫 View QR E-Ticket
                        </button>
                      </div>
                    )}

                    {/* Reschedule & Cancel Buttons (For Waiting Bookings) */}
                    {appt.status === 'waiting' && (
                      <>
                        {reschedulingId === appt._id ? (
                          <div
                            style={{
                              marginTop: '12px',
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
                              marginTop: '8px',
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

      {/* QR Code E-Ticket Popup Modal */}
      {ticketModalAppt && (
        <div className="ticket-modal-overlay" onClick={() => setTicketModalAppt(null)}>
          <div className="ticket-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="ticket-modal-header">
              <div>
                <h3>QUEUEEASE E-TICKET</h3>
                <span>Ref: {getTicketRef(ticketModalAppt._id)}</span>
              </div>
              <div className="ticket-token-badge">
                #{String(ticketModalAppt.queueNumber).padStart(2, '0')}
              </div>
            </div>

            <div className="ticket-modal-body">
              <div className="qr-preview-box">
                {qrImageUrl && <img src={qrImageUrl} alt="Appointment QR Code" />}
                <span>Scan QR Code at Hospital Desk</span>
              </div>

              <div className="ticket-details-grid">
                <div>
                  <small>Patient Name</small>
                  <strong>{activePatient.name}</strong>
                </div>
                <div>
                  <small>Contact Phone</small>
                  <strong>{activePatient.phone}</strong>
                </div>
                <div>
                  <small>Medical Center</small>
                  <strong>
                    {ticketModalAppt.center?.name} ({ticketModalAppt.center?.city})
                  </strong>
                </div>
                <div>
                  <small>Doctor / Service</small>
                  <strong>
                    {ticketModalAppt.doctorName} ({ticketModalAppt.specialty})
                  </strong>
                </div>
                <div>
                  <small>Appointment Date</small>
                  <strong>{ticketModalAppt.date}</strong>
                </div>
                <div>
                  <small>Session Time</small>
                  <strong>{ticketModalAppt.timeSlot}</strong>
                </div>
              </div>
            </div>

            <div className="ticket-modal-footer">
              <button
                type="button"
                className="btn-pdf-download"
                onClick={() => handleDownloadPdfTicket(ticketModalAppt)}
              >
                📥 Download Official PDF Receipt
              </button>
              <button
                type="button"
                className="btn-outline-sm"
                style={{ padding: '10px 18px' }}
                onClick={() => setTicketModalAppt(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerDashboard;