import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Home from './pages/Home';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import DoctorDashboard from './pages/DoctorDashboard';
import DoctorPatientChart from './pages/DoctorPatientChart';
import PatientDashboard from './pages/PatientDashboard';

function ProtectedRoute({ allowedRole, children }) {
  const token = localStorage.getItem('token');
  const role = (localStorage.getItem('role') || '').toUpperCase();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRole && !role.includes(allowedRole)) {
    if (role.includes('ADMIN')) return <Navigate to="/admin" replace />;
    if (role.includes('DOCTOR')) return <Navigate to="/doctor" replace />;
    return <Navigate to="/patient" replace />;
  }

  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRole="ADMIN">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/doctor"
          element={
            <ProtectedRoute allowedRole="DOCTOR">
              <DoctorDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/doctor/patients/:patientCode"
          element={
            <ProtectedRoute allowedRole="DOCTOR">
              <DoctorPatientChart />
            </ProtectedRoute>
          }
        />

        <Route
          path="/patient"
          element={
            <ProtectedRoute allowedRole="PATIENT">
              <PatientDashboard />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
