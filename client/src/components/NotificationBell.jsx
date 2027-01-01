import React, { useContext, useState } from 'react'
import { Link } from 'react-router-dom'
import { FaRegBell } from 'react-icons/fa'
import ChatContext from '../context/chat/ChatContext'
import { preview } from '../utils/chat'
import Avatar from './Avatar'

// lists the chats that have unread messages
const NotificationBell = () => {
  const [open, setOpen] = useState(false)
  const { chats, details, unreadTotal } = useContext(ChatContext)
  const unread = chats.filter((chat) => chat.unread > 0)

  return (
    <div className="bell" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button className="icon-btn" onClick={() => setOpen(!open)} aria-expanded={open}
        aria-label={`Notifications, ${unreadTotal} unread`}>
        <FaRegBell />
        {unreadTotal > 0 && <span className="bell-dot"></span>}
      </button>

      {open && (
        <div className="bell-menu">
          <h6 className="px-3 pt-3">Notifications</h6>
          {unread.length === 0 && <p className="px-3 pb-2 small text-muted">You are all caught up.</p>}
          {unread.map((chat) => {
            const info = details(chat)
            return (
              <Link key={chat._id} to={`/chat/${chat._id}`} className="bell-item" onClick={() => setOpen(false)}>
                <Avatar src={info.avatar} name={info.name} group={info.isGroup} size={36} />
                <span className="min-w-0">
                  <b className="d-block text-truncate">{info.name}</b>
                  <small className="d-block text-truncate text-muted">{chat.unread} new · {preview(chat.latestMessage)}</small>
                </span>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default NotificationBell
