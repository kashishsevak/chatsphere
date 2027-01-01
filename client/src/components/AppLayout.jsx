import React, { useContext } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { toast } from 'react-toastify'
import { FaCommentDots, FaUsers, FaUserFriends, FaUser, FaCog, FaSignOutAlt, FaUserSlash } from 'react-icons/fa'
import UserContext from '../context/user/UserContext'
import ChatContext from '../context/chat/ChatContext'
import { errorMessage } from '../api/apiInstance'
import Logo from './Logo'
import Avatar from './Avatar'
import './AppLayout.css'

const links = [
  { to: '/', label: 'Chats', icon: FaCommentDots, match: (path) => path === '/' || path.startsWith('/chat') },
  { to: '/groups', label: 'Groups', icon: FaUsers, match: (path) => path.startsWith('/groups') },
  { to: '/search', label: 'Users', icon: FaUserFriends, match: (path) => path === '/search' },
  { to: '/blocked', label: 'Blocked', icon: FaUserSlash, match: (path) => path.startsWith('/blocked') },
  { to: '/profile', label: 'Profile', icon: FaUser, match: (path) => path === '/profile' },
  { to: '/settings', label: 'Settings', icon: FaCog, match: (path) => path === '/settings' }
]

const AppLayout = () => {
  const { user, logout } = useContext(UserContext)
  const { connected, unreadTotal } = useContext(ChatContext)
  const { pathname } = useLocation()

  // on phones the bottom bar makes room for an open conversation
  const inConversation = /^\/(chat|groups|blocked)\/(?!new)./.test(pathname)

  const handleLogout = async () => {
    try {
      await logout()
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  return (
    <div className={`app-shell ${inConversation ? 'in-conversation' : ''}`}>
      <nav className="app-nav" aria-label="Main">
        <div className="app-brand">
          <Logo />
          <span>ChatSphere</span>
        </div>

        {links.map(({ to, label, icon: Icon, match }) => (
          <NavLink key={to} to={to} className={() => `app-link ${match(pathname) ? 'active' : ''}`} title={label}>
            <Icon />
            <span>{label}</span>
            {label === 'Chats' && unreadTotal > 0 && <b className="nav-count">{unreadTotal > 99 ? '99+' : unreadTotal}</b>}
          </NavLink>
        ))}

        <Link to="/profile" className="app-me">
          <Avatar src={user.avatar} name={user.name} size={40} online={connected} />
          <span className="min-w-0">
            <b className="d-block text-truncate">{user.name}</b>
            <small>{connected ? 'Online' : 'Offline'}</small>
          </span>
        </Link>

        <button className="app-link app-logout" onClick={handleLogout} title="Logout">
          <FaSignOutAlt />
          <span>Logout</span>
        </button>
      </nav>

      <main className="app-main">
        {!connected && <div className="offline-bar" role="status">Connection lost. Reconnecting…</div>}
        <Outlet />
      </main>
    </div>
  )
}

export default AppLayout
