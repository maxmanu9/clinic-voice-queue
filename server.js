const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// In-memory store for clinic doctors and live appointments
const doctors = [
  { id: 'dr-ramesh', name: 'Dr. Ramesh Kumar', specialty: 'General Physician', clinic: 'Nandikotkur Road Clinic, Kurnool', avgConsultMins: 15, delayMins: 0 },
  { id: 'dr-lakshmi', name: 'Dr. Lakshmi Devi', specialty: 'Cardiologist & Geriatrics', clinic: 'RS Road Heart & Care, Kurnool', avgConsultMins: 20, delayMins: 10 },
  { id: 'dr-suresh', name: 'Dr. Suresh Reddy', specialty: 'Orthopedics', clinic: 'Bellary Chowrasta Ortho Center, Kurnool', avgConsultMins: 15, delayMins: 0 }
];

let appointments = [
  {
    token: 'A-101',
    patientName: 'Srinivas Rao',
    doctorId: 'dr-ramesh',
    doctorName: 'Dr. Ramesh Kumar',
    dateLabel: 'Today',
    slotTime: '10:00 AM',
    reason: 'Seasonal fever and checkup',
    language: 'Telugu',
    status: 'In Consultation'
  },
  {
    token: 'A-102',
    patientName: 'Padmavathi',
    doctorId: 'dr-ramesh',
    doctorName: 'Dr. Ramesh Kumar',
    dateLabel: 'Today',
    slotTime: '10:15 AM',
    reason: 'Blood pressure follow-up',
    language: 'Telugu',
    status: 'Waiting (Next)'
  }
];

let tokenCounter = 103;

// Helper to calculate estimated slot time
function computeSlotTime(doctorId, preferredShift) {
  const doctor = doctors.find(d => d.id === doctorId) || doctors[0];
  const existingCount = appointments.filter(a => a.doctorId === doctor.id).length;
  const baseHour = preferredShift === 'Evening' ? 17 : 10;
  const totalMinutes = existingCount * doctor.avgConsultMins + doctor.delayMins;

  const hour = baseHour + Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour > 12 ? hour - 12 : hour;
  const displayMins = mins < 10 ? `0${mins}` : mins;

  return {
    slotTime: `${displayHour}:${displayMins} ${suffix}`,
    peopleAhead: existingCount,
    estimatedWaitMins: totalMinutes
  };
}

// API: Check optional external AI key status (never crashes without keys)
app.get('/api/status', (req, res) => {
  const externalVoiceKeySet = Boolean(process.env.EXTERNAL_VOICE_API_KEY && process.env.EXTERNAL_VOICE_API_KEY !== 'your_optional_key_here');
  res.json({
    status: 'ok',
    mode: externalVoiceKeySet ? 'Cloud AI Voice + Browser Speech' : 'Offline-Ready Browser Speech (key not set)',
    keyStatus: externalVoiceKeySet ? 'configured' : 'key not set'
  });
});

// API: Get doctors and current live queue
app.get('/api/queue', (req, res) => {
  res.json({ doctors, appointments });
});

// API: Book a new voice-parsed appointment
app.post('/api/appointments', (req, res) => {
  const { patientName, doctorId, dateLabel, preferredShift, reason, language } = req.body;

  if (!patientName || !patientName.trim()) {
    return res.status(400).json({ error: 'Patient name is required.' });
  }

  const doctor = doctors.find(d => d.id === doctorId) || doctors[0];
  const slotDetails = computeSlotTime(doctor.id, preferredShift || 'Morning');
  const token = `A-${tokenCounter++}`;

  const newAppointment = {
    token,
    patientName: patientName.trim(),
    doctorId: doctor.id,
    doctorName: doctor.name,
    dateLabel: dateLabel || 'Tomorrow',
    slotTime: slotDetails.slotTime,
    reason: (reason && reason.trim()) || 'General Consultation',
    language: language || 'English',
    status: `Waiting (${slotDetails.peopleAhead} ahead)`
  };

  appointments.push(newAppointment);
  res.status(201).json({
    appointment: newAppointment,
    slotDetails,
    doctor
  });
});

// API: Simulate doctor running late by +15 mins (live status update demo)
app.post('/api/doctors/:id/delay', (req, res) => {
  const doctor = doctors.find(d => d.id === req.params.id);
  if (!doctor) {
    return res.status(404).json({ error: 'Doctor not found.' });
  }
  doctor.delayMins += 15;
  res.json({ message: `${doctor.name} is delayed by ${doctor.delayMins} mins.`, doctor });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Clinic Voice Queue running at http://localhost:${PORT}`);
});
