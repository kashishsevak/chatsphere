import React, { useContext, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import { FaLock, FaArrowRight } from 'react-icons/fa'
import apiInstance, { errorMessage } from '../api/apiInstance'
import UserContext from '../context/user/UserContext'
import AuthLayout, { AuthField } from '../components/AuthLayout'

const ResetPassword = () => {
  const [formData, setFormData] = useState({ password: '', confirmPassword: '' })
  const [busy, setBusy] = useState(false)

  const { token } = useParams()
  const navigate = useNavigate()
  const { setUser } = useContext(UserContext)

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData({ ...formData, [name]: value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match.')
      return
    }

    setBusy(true)

    try {
      const res = await apiInstance.post(`/auth/reset-password/${token}`, { password: formData.password })
      toast.success(res.data.message)
      // the old session no longer works
      setUser(null)
      navigate('/login')
    } catch (error) {
      toast.error(errorMessage(error))
      setBusy(false)
    }
  }

  return (
    <AuthLayout tagline="Choose a password you have not used before" title="Reset Password" subtitle="Enter your new password">
      <form onSubmit={handleSubmit}>
        <AuthField icon={FaLock} label="New Password" type="password" name="password" autoComplete="new-password"
          required minLength="8" value={formData.password} onChange={handleChange} />

        <AuthField icon={FaLock} label="Confirm Password" type="password" name="confirmPassword" autoComplete="new-password"
          required value={formData.confirmPassword} onChange={handleChange} />

        <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
          {busy ? 'Saving…' : <>Change password <FaArrowRight className="ms-1" /></>}
        </button>
      </form>

      <p className="text-center small mt-4 mb-0">
        <Link to="/login">Back to Login</Link>
      </p>
    </AuthLayout>
  )
}

export default ResetPassword
