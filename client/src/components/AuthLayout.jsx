import React, { useState } from 'react'
import { FaEye, FaEyeSlash } from 'react-icons/fa'
import Logo from './Logo'
import ThemeToggle from './ThemeToggle'
import './AuthLayout.css'

// input with an icon and a small label inside the box, as in the login design
export const AuthField = ({ icon: Icon, label, type = 'text', ...props }) => {
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'

  return (
    <div className="auth-field">
      <Icon className="auth-field-icon" />
      <label>
        <span>{label}</span>
        <input type={isPassword && visible ? 'text' : type} {...props} />
      </label>
      {isPassword && (
        <button type="button" className="icon-btn" onClick={() => setVisible(!visible)}
          aria-label={visible ? 'Hide password' : 'Show password'}>
          {visible ? <FaEyeSlash /> : <FaEye />}
        </button>
      )}
    </div>
  )
}

const AuthLayout = ({ tagline, title, subtitle, rocket, children }) => (
  <section className="auth-section">
    <div className={`auth-card ${rocket ? 'rocket' : ''}`}>
      <aside className="auth-hero">
        <div className="auth-logo">
          <Logo size={42} />
          <h1>ChatSphere</h1>
        </div>
        <p className="auth-motto">Connect • Chat • Share</p>
        <p className="auth-tagline">{tagline}</p>
      </aside>

      <div className="auth-form">
        <ThemeToggle className="auth-theme" />
        <h2>{title}</h2>
        <p className="text-muted mb-4">{subtitle}</p>
        {children}
      </div>
    </div>
  </section>
)

export default AuthLayout
