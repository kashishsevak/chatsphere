import React, { useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'react-toastify'
import { FaUser, FaRegBell, FaPalette, FaUserSlash, FaInfoCircle, FaSignOutAlt, FaSun, FaMoon } from 'react-icons/fa'
import apiInstance, { errorMessage } from '../api/apiInstance'
import UserContext from '../context/user/UserContext'
import Avatar from '../components/Avatar'
import './Settings.css'

const BlockedUsers = () => {
  const { user, setUser } = useContext(UserContext)
  const [users, setUsers] = useState(null)

  useEffect(() => {
    let ignore = false

    apiInstance.get('/user/blocked')
      .then((res) => !ignore && setUsers(res.data.users))
      .catch((error) => toast.error(errorMessage(error)))

    return () => { ignore = true }
  }, [user.blocked.length])

  const unblock = async (id) => {
    try {
      const res = await apiInstance.put(`/user/${id}/block`)
      toast.success(res.data.message)
      setUser(res.data.user)
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  if (!users) return <div className="settings-extra text-muted">Loading…</div>
  if (!users.length) return <div className="settings-extra text-muted">You have not blocked anyone.</div>

  return (
    <div className="settings-extra">
      {users.map((person) => (
        <div key={person._id} className="d-flex align-items-center gap-2 py-1">
          <Avatar src={person.avatar} name={person.name} size={32} />
          <span className="flex-grow-1 text-truncate">{person.name}</span>
          <button className="btn btn-soft btn-sm" onClick={() => unblock(person._id)}>Unblock</button>
        </div>
      ))}
    </div>
  )
}

const Account = () => {
  const { user } = useContext(UserContext)

  return (
    <div className="d-flex flex-wrap align-items-center gap-3">
      <Avatar src={user.avatar} name={user.name} size={64} />
      <div className="flex-grow-1 min-w-0">
        <b className="d-block text-truncate">{user.name}</b>
        <small className="text-muted text-break">{user.email}</small>
      </div>
      <Link to="/profile" className="btn btn-soft">View profile</Link>
    </div>
  )
}

const Appearance = () => {
  const { theme, toggleTheme } = useContext(UserContext)
  const choices = [['light', 'Light', FaSun], ['dark', 'Dark', FaMoon]]

  return (
    <div className="theme-choices">
      {choices.map(([value, label, Icon]) => (
        <button key={value} className={theme === value ? 'active' : ''} aria-pressed={theme === value}
          onClick={() => theme !== value && toggleTheme()}>
          <Icon />
          <span>{label}</span>
        </button>
      ))}
    </div>
  )
}

const Notifications = () => {
  const { notify, setNotify } = useContext(UserContext)
  const [, setAnswered] = useState(false)

  const toggleNotifications = async () => {
    setNotify(!notify)

    if (!notify && window.Notification?.permission === 'default') {
      await Notification.requestPermission()
    }
  }

  return (
    <>
      <button className="settings-row" onClick={toggleNotifications} role="switch" aria-checked={notify}>
        <span>New message notifications</span>
        <i className={`switch ${notify ? 'on' : ''}`}></i>
      </button>
      {notify && window.Notification?.permission === 'denied' && (
        <p className="small text-muted mt-3">Desktop pop-ups are blocked in your browser. In-app alerts still appear.</p>
      )}
      {notify && window.Notification?.permission === 'default' && (
        <button className="btn btn-soft btn-sm mt-3" onClick={() => Notification.requestPermission().then(() => setAnswered(true))}>
          Allow desktop pop-ups
        </button>
      )}
    </>
  )
}

const About = () => (
  <p className="text-muted mb-0">
    ChatSphere 1.0. Chat smarter, connect better: private and group messaging in real time.
  </p>
)

const sections = [
  { name: 'Account', icon: FaUser, Panel: Account },
  { name: 'Notifications', icon: FaRegBell, Panel: Notifications },
  { name: 'Appearance', icon: FaPalette, Panel: Appearance },
  { name: 'Blocked Users', icon: FaUserSlash, Panel: BlockedUsers },
  { name: 'About', icon: FaInfoCircle, Panel: About }
]

const Settings = () => {
  const { logout } = useContext(UserContext)
  const [active, setActive] = useState('Appearance')
  const { Panel } = sections.find((section) => section.name === active)

  const handleLogout = async () => {
    try {
      await logout()
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  return (
    <div className="settings-page">
      <nav className="settings-menu" aria-label="Settings">
        <h1>Settings</h1>
        {sections.map(({ name, icon: Icon }) => (
          <button key={name} className={active === name ? 'active' : ''} aria-current={active === name} onClick={() => setActive(name)}>
            <Icon />
            <span>{name}</span>
          </button>
        ))}
        <button className="danger" onClick={handleLogout}>
          <FaSignOutAlt />
          <span>Logout</span>
        </button>
      </nav>

      <section className="settings-content">
        <div className="settings-card">
          <h2>{active}</h2>
          <Panel />
        </div>
      </section>
    </div>
  )
}

export default Settings
