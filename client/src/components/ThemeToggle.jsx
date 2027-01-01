import React, { useContext } from 'react'
import { FaMoon, FaSun } from 'react-icons/fa'
import UserContext from '../context/user/UserContext'

const ThemeToggle = ({ className = '' }) => {
  const { theme, toggleTheme } = useContext(UserContext)
  const label = theme === 'dark' ? 'Use light mode' : 'Use dark mode'

  return (
    <button type="button" className={`icon-btn ${className}`} onClick={toggleTheme} aria-label={label} title={label}>
      {theme === 'dark' ? <FaSun /> : <FaMoon />}
    </button>
  )
}

export default ThemeToggle
