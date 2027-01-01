import React, { useContext, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'react-toastify'
import { FaPen, FaCog } from 'react-icons/fa'
import apiInstance, { errorMessage } from '../api/apiInstance'
import UserContext from '../context/user/UserContext'
import ChatContext from '../context/chat/ChatContext'
import { MAX_FILE_SIZE } from '../utils/format'
import Avatar from '../components/Avatar'
import './Profile.css'

const EditProfile = ({ onClose }) => {
  const { user, setUser } = useContext(UserContext)
  const [formData, setFormData] = useState({ name: user.name, bio: user.bio })
  const [picture, setPicture] = useState(null)
  const [removeAvatar, setRemoveAvatar] = useState(false)
  const [busy, setBusy] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData({ ...formData, [name]: value })
  }

  const choosePicture = (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (file.size > MAX_FILE_SIZE) return toast.error('File is too large (5 MB max).')

    const reader = new FileReader()
    reader.onload = () => {
      setPicture({ file, url: reader.result })
      setRemoveAvatar(false)
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)

    const form = new FormData()
    form.append('name', formData.name)
    form.append('bio', formData.bio)
    if (picture) form.append('avatar', picture.file)
    if (removeAvatar) form.append('removeAvatar', 'true')

    try {
      const res = await apiInstance.put('/user/profile', form)
      toast.success(res.data.message)
      setUser(res.data.user)
      onClose()
    } catch (error) {
      toast.error(errorMessage(error))
      setBusy(false)
    }
  }

  const shown = picture?.url || (removeAvatar ? '' : user.avatar)

  return (
    <form className="text-start" onSubmit={handleSubmit}>
      <div className="text-center mb-3">
        <Avatar src={shown} name={formData.name} size={120} />
        <div className="mt-2 d-flex justify-content-center gap-2">
          <label className="btn btn-soft btn-sm">
            Upload photo
            <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="visually-hidden" onChange={choosePicture} />
          </label>
          {shown && (
            <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => { setPicture(null); setRemoveAvatar(true) }}>
              Remove
            </button>
          )}
        </div>
      </div>

      <label className="form-label" htmlFor="name">Name</label>
      <input id="name" name="name" className="form-control mb-3" maxLength="50" required value={formData.name} onChange={handleChange} />

      <label className="form-label" htmlFor="bio">Bio</label>
      <textarea id="bio" name="bio" className="form-control mb-3" rows="3" maxLength="160" value={formData.bio} onChange={handleChange} />

      <div className="d-flex gap-2">
        <button type="button" className="btn btn-soft flex-fill" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary flex-fill" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      </div>
    </form>
  )
}

const Profile = () => {
  const { user } = useContext(UserContext)
  const { chats, connected } = useContext(ChatContext)
  const [editing, setEditing] = useState(false)

  const groups = chats.filter((chat) => chat.isGroup).length
  const stats = [
    ['Total Chats', chats.length],
    ['Direct Chats', chats.length - groups],
    ['Groups', groups]
  ]

  return (
    <section className="profile-page">
      <header className="profile-header">
        <h1>My Profile</h1>
        <div className="d-flex gap-2">
          <Link to="/settings" className="icon-btn" aria-label="Settings" title="Settings"><FaCog /></Link>
          {!editing && (
            <button className="btn btn-primary" onClick={() => setEditing(true)}>
              <FaPen className="me-2" />Edit Profile
            </button>
          )}
        </div>
      </header>

      <div className="profile-card">
        {editing
          ? <EditProfile onClose={() => setEditing(false)} />
          : (
            <>
              <div className="profile-summary">
                <Avatar src={user.avatar} name={user.name} size={140} />
                <div className="min-w-0">
                  <h2>{user.name}</h2>
                  <p className="mb-1 fw-semibold"><span className={`status-dot ${connected ? '' : 'off'}`}></span>{connected ? 'Online' : 'Offline'}</p>
                  <p className="text-muted mb-0 text-break">{user.email}</p>
                </div>
              </div>

              <div className="profile-stats">
                {stats.map(([label, value]) => (
                  <div key={label}>
                    <b>{value}</b>
                    <span>{label}</span>
                  </div>
                ))}
              </div>

              <h3>About</h3>
              <p className="profile-bio">{user.bio || 'No bio yet. Use "Edit Profile" to add one.'}</p>
            </>
          )}
      </div>
    </section>
  )
}

export default Profile
