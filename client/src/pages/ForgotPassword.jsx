import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'react-toastify'
import { FaEnvelope, FaArrowRight } from 'react-icons/fa'
import apiInstance, { errorMessage } from '../api/apiInstance'
import AuthLayout, { AuthField } from '../components/AuthLayout'

const ForgotPassword = () => {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState('')
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)

    try {
      const res = await apiInstance.post('/auth/forgot-password', { email })
      setSent(res.data.message)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout tagline="We will help you get back in" title="Forgot Password?" subtitle="We will send a reset link to your email">
      {sent
        ? <div className="alert alert-primary" role="status">{sent}</div>
        : (
          <form onSubmit={handleSubmit}>
            <AuthField icon={FaEnvelope} label="Email Address" type="email" name="email" placeholder="you@example.com"
              autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />

            <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
              {busy ? 'Sending…' : <>Send reset link <FaArrowRight className="ms-1" /></>}
            </button>
          </form>
        )}

      <p className="text-center small mt-4 mb-0">
        <Link to="/login">Back to Login</Link>
      </p>
    </AuthLayout>
  )
}

export default ForgotPassword
