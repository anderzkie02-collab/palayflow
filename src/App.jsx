import { Navigate, Route, Routes } from 'react-router-dom'
import { useApp } from './store'
import { Skeleton } from './ui'
import { Guard, Login, Register, home } from './auth'
import { SupplierPanel, CustomerPanel, DriverPanelRoute } from './layouts'

export default function App() {
  const { user, booting } = useApp()
  if (booting) return <div className="p-10"><Skeleton rows={3} /></div>
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/driver/*" element={<Guard role="driver"><DriverPanelRoute /></Guard>} />
      <Route path="/supplier/*" element={<Guard role="supplier"><SupplierPanel /></Guard>} />
      <Route path="/customer/*" element={<Guard role="customer"><CustomerPanel /></Guard>} />
      <Route path="*" element={<Navigate to={user ? home(user.role) : '/login'} replace />} />
    </Routes>
  )
}
