import React, { useContext, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'react-toastify'
import { FaEnvelope, FaLock, FaArrowRight } from 'react-icons/fa'
import apiInstance, { errorMessage } from '../api/apiInstance'
import UserContext from '../context/user/UserContext'
import AuthLayout, { AuthField } from '../components/AuthLayout'

const Login = () => {
  const [formData, setFormData] = useState({ email: '', password: '', remember: false })
  const [busy, setBusy] = useState(false)

  const { setUser } = useContext(UserContext)

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData({ ...formData, [name]: type === 'checkbox' ? checked : value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)

    try {
      const res = await apiInstance.post('/auth/login', formData)
      toast.success(res.data.message)
      setUser(res.data.user)
    } catch (error) {
      toast.error(errorMessage(error))
      setBusy(false)
    }
  }

  return (
    <AuthLayout tagline="Stay connected with your friends and community" title="Welcome Back!" subtitle="Login to continue your journey">
      <form onSubmit={handleSubmit}>
        <AuthField icon={FaEnvelope} label="Email Address" type="email" name="email" placeholder="you@example.com"
          autoComplete="email" required value={formData.email} onChange={handleChange} />

        <AuthField icon={FaLock} label="Password" type="password" name="password" placeholder="Enter your password"
          autoComplete="current-password" required value={formData.password} onChange={handleChange} />

        <div className="d-flex justify-content-between align-items-center mb-3 small">
          <label className="form-check m-0">
            <input type="checkbox" className="form-check-input" name="remember" checked={formData.remember} onChange={handleChange} />
            <span className="form-check-label">Remember me</span>
          </label>
          <Link to="/forgot-password">Forgot Password?</Link>
        </div>

        <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
          {busy ? 'Logging in…' : <>Login <FaArrowRight className="ms-1" /></>}
        </button>
      </form>

      <div className="auth-divider">OR</div>

      <p className="text-center small mb-0">
        Don't have an account? <Link to="/register">Register</Link>
      </p>
    </AuthLayout>
  )
}

export default Login
