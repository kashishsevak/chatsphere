import React, { useContext, useState } from 'react'
import { toast } from 'react-toastify'
import { FaTimes, FaBan, FaBell, FaBellSlash, FaCamera, FaSignOutAlt, FaUserPlus } from 'react-icons/fa'
import apiInstance, { errorMessage } from '../api/apiInstance'
import ChatContext from '../context/chat/ChatContext'
import UserContext from '../context/user/UserContext'
import useUserSearch from '../hooks/useUserSearch'
import { lastSeenText, MAX_FILE_SIZE } from '../utils/format'
import Avatar from './Avatar'
import './ChatInfo.css'

// runs an API call and reports the outcome
const run = async (request) => {
  try {
    const res = await request()
    toast.success(res.data.message)
    return res.data
  } catch (error) {
    toast.error(errorMessage(error))
  }
}

const ContactInfo = ({ chat }) => {
  const { details } = useContext(ChatContext)
  const { user, setUser } = useContext(UserContext)
  const other = details(chat)
  const muted = user.muted.includes(other.id)
  const blocked = user.blocked.includes(other.id)

  const toggle = async (action) => {
    if (action === 'block' && !blocked && !window.confirm(`Block ${other.name}? Neither of you will be able to send messages.`)) return

    const data = await run(() => apiInstance.put(`/user/${other.id}/${action}`))
    if (data) setUser(data.user)
  }

  return (
    <div className="text-center">
      <Avatar src={other.avatar} name={other.name} online={other.online} size={96} />
      <h5 className="mt-3 mb-0 fw-bold">{other.name}</h5>
      <p className="text-muted small mb-1">{other.email}</p>
      {!chat.blocked && <p className="small">{other.online ? 'Online' : lastSeenText(other.lastSeen)}</p>}
      {other.bio && <p className="info-bio">{other.bio}</p>}

      <div className="d-grid gap-2 mt-4">
        <button className="btn btn-soft" onClick={() => toggle('mute')}>
          {muted ? <><FaBell className="me-2" />Unmute notifications</> : <><FaBellSlash className="me-2" />Mute notifications</>}
        </button>
        <button className="btn btn-outline-danger" onClick={() => toggle('block')}>
          <FaBan className="me-2" />{blocked ? 'Unblock user' : 'Block user'}
        </button>
      </div>
    </div>
  )
}

const GroupInfo = ({ chat }) => {
  const { user } = useContext(UserContext)
  const [name, setName] = useState(chat.groupName)
  const [term, setTerm] = useState('')
  const { users } = useUserSearch(term)

  const admin = chat.admins.includes(user._id)
  const url = `/chat/${chat._id}`
  const found = users.filter((person) => !chat.members.some((member) => member._id === person._id))

  const rename = (e) => {
    e.preventDefault()
    run(() => apiInstance.patch(`${url}/group`, { groupName: name }))
  }

  const changePicture = (e) => {
    const file = e.target.files[0]
    e.target.value = ''

    if (!file) return
    if (file.size > MAX_FILE_SIZE) return toast.error('File is too large (5 MB max).')

    const form = new FormData()
    form.append('avatar', file)
    run(() => apiInstance.patch(`${url}/group`, form))
  }

  const add = async (person) => {
    const data = await run(() => apiInstance.post(`${url}/members`, { userIds: [person._id] }))
    if (data) setTerm('')
  }

  const remove = (member) => {
    const leaving = member._id === user._id
    if (!window.confirm(leaving ? 'Leave this group?' : `Remove ${member.name} from the group?`)) return
    run(() => apiInstance.delete(`${url}/members/${member._id}`))
  }

  return (
    <>
      <div className="text-center">
        <Avatar src={chat.groupAvatar} name={chat.groupName} group size={96} />
        {admin && (
          <label className="btn btn-link btn-sm d-block">
            <FaCamera className="me-1" />Change picture
            <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="visually-hidden" onChange={changePicture} />
          </label>
        )}
        <h5 className="mt-2 mb-0 fw-bold">{chat.groupName}</h5>
        <p className="text-muted small">{chat.members.length} members</p>
      </div>

      {admin && (
        <>
          <form className="input-group mb-3" onSubmit={rename}>
            <input className="form-control" value={name} maxLength="50" required aria-label="Group name" onChange={(e) => setName(e.target.value)} />
            <button className="btn btn-primary" disabled={!name.trim() || name.trim() === chat.groupName}>Rename</button>
          </form>

          <input className="form-control mb-2" placeholder="Add people by name or email" aria-label="Add members" value={term} onChange={(e) => setTerm(e.target.value)} />
          {found.map((person) => (
            <button key={person._id} className="member-row member-add" onClick={() => add(person)}>
              <Avatar src={person.avatar} name={person.name} size={34} />
              <span className="flex-grow-1 text-truncate text-start">{person.name}</span>
              <FaUserPlus />
            </button>
          ))}
        </>
      )}

      <h6 className="small text-muted mt-3">MEMBERS</h6>
      {chat.members.map((member) => {
        const isAdmin = chat.admins.includes(member._id)
        const me = member._id === user._id

        return (
          <div key={member._id} className="member-row">
            <Avatar src={member.avatar} name={member.name} online={!me && member.isOnline} size={38} />
            <div className="flex-grow-1 min-w-0">
              <div className="text-truncate fw-semibold">{me ? 'You' : member.name}</div>
              {isAdmin && <span className="badge text-bg-primary">Admin</span>}
              {admin && !me && (
                <div className="member-actions">
                  <button onClick={() => run(() => apiInstance.put(`${url}/admins/${member._id}`))}>
                    {isAdmin ? 'Dismiss admin' : 'Make admin'}
                  </button>
                  <button className="text-danger" onClick={() => remove(member)}>Remove</button>
                </div>
              )}
            </div>
          </div>
        )
      })}

      <button className="btn btn-outline-danger w-100 mt-3" onClick={() => remove(user)}>
        <FaSignOutAlt className="me-2" />Leave group
      </button>
    </>
  )
}

// pictures among the messages loaded so far
const SharedMedia = ({ messages }) => {
  const images = messages.filter((message) => message.type === 'image' && !message.isDeleted).slice(-6).reverse()

  return (
    <>
      <h6 className="small text-muted mt-4">SHARED MEDIA</h6>
      {!images.length && <p className="small text-muted">No pictures shared recently.</p>}
      <div className="media-grid">
        {images.map((message) => (
          <a key={message._id} href={message.fileUrl} target="_blank" rel="noreferrer">
            <img src={message.fileUrl} alt={message.fileName || 'Shared'} />
          </a>
        ))}
      </div>
    </>
  )
}

const ChatInfo = ({ chat, messages, onClose }) => (
  <aside className="chat-info" aria-label="Chat details">
    <header className="d-flex justify-content-between align-items-center mb-2">
      <h6 className="m-0 fw-bold">{chat.isGroup ? 'Group info' : 'Contact info'}</h6>
      <button className="icon-btn" onClick={onClose} aria-label="Close details"><FaTimes /></button>
    </header>
    {chat.isGroup ? <GroupInfo chat={chat} /> : <ContactInfo chat={chat} />}
    <SharedMedia messages={messages} />
  </aside>
)

export default ChatInfo
