import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import { FaUser, FaEnvelope, FaLock, FaArrowRight } from 'react-icons/fa'
import apiInstance, { errorMessage } from '../api/apiInstance'
import AuthLayout, { AuthField } from '../components/AuthLayout'

const Register = () => {
  const [formData, setFormData] = useState({ name: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)

  const navigate = useNavigate()

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData({ ...formData, [name]: value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)

    try {
      const res = await apiInstance.post('/auth/register', formData)
      toast.success(res.data.message)
      navigate('/login')
    } catch (error) {
      toast.error(errorMessage(error))
      setBusy(false)
    }
  }

  return (
    <AuthLayout rocket tagline="Join our community and start chatting!" title="Create Account" subtitle="Join our community today!">
      <form onSubmit={handleSubmit}>
        <AuthField icon={FaUser} label="Full Name" name="name" placeholder="Your name" maxLength="50"
          autoComplete="name" required value={formData.name} onChange={handleChange} />

        <AuthField icon={FaEnvelope} label="Email Address" type="email" name="email" placeholder="you@example.com"
          autoComplete="email" required value={formData.email} onChange={handleChange} />

        <AuthField icon={FaLock} label="Password" type="password" name="password" placeholder="Create a password"
          autoComplete="new-password" required minLength="8" value={formData.password} onChange={handleChange} />

        <p className="small text-muted">At least 8 characters with uppercase, lowercase, number and symbol.</p>

        <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
          {busy ? 'Creating…' : <>Register <FaArrowRight className="ms-1" /></>}
        </button>
      </form>

      <hr />

      <p className="text-center small mb-0">
        Already have an account? <Link to="/login">Login</Link>
      </p>
    </AuthLayout>
  )
}

export default Register
