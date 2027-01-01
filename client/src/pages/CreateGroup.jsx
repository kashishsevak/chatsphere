import React, { useContext, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import { FaUsers, FaTimes, FaArrowRight, FaCamera } from 'react-icons/fa'
import apiInstance, { errorMessage } from '../api/apiInstance'
import ChatContext from '../context/chat/ChatContext'
import useUserSearch from '../hooks/useUserSearch'
import { MAX_FILE_SIZE } from '../utils/format'
import Avatar from '../components/Avatar'
import './Search.css'
import './CreateGroup.css'

const CreateGroup = () => {
  const [groupName, setGroupName] = useState('')
  const [members, setMembers] = useState([])
  const [term, setTerm] = useState('')
  const [picture, setPicture] = useState(null)
  const [busy, setBusy] = useState(false)

  const { users } = useUserSearch(term)
  const { loadChats } = useContext(ChatContext)
  const navigate = useNavigate()

  const found = users.filter((person) => !members.some((member) => member._id === person._id))

  const choosePicture = (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (file.size > MAX_FILE_SIZE) return toast.error('File is too large (5 MB max).')

    const reader = new FileReader()
    reader.onload = () => setPicture({ file, url: reader.result })
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)

    try {
      const res = await apiInstance.post('/chat/group', { groupName, members: members.map((member) => member._id) })
      const id = res.data.chat._id
      toast.success(res.data.message)

      if (picture) {
        const form = new FormData()
        form.append('avatar', picture.file)
        // the group already exists, so a failed picture only shows a warning
        await apiInstance.patch(`/chat/${id}/group`, form).catch((error) => toast.warn(errorMessage(error)))
      }

      await loadChats()
      navigate(`/groups/${id}`)
    } catch (error) {
      toast.error(errorMessage(error))
      setBusy(false)
    }
  }

  return (
    <section className="panel-page">
      <h1 className="page-title">Create New Group</h1>

      <form onSubmit={handleSubmit}>
        <label className="group-picture" title="Choose a group picture">
          {picture ? <img src={picture.url} alt="Group picture preview" /> : <FaUsers />}
          <span><FaCamera /></span>
          <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="visually-hidden"
            onChange={choosePicture} aria-label="Group picture" />
        </label>

        <label className="form-label fw-semibold" htmlFor="groupName">Group Name</label>
        <input id="groupName" className="form-control mb-3" placeholder="e.g. College Friends" maxLength="50" required
          value={groupName} onChange={(e) => setGroupName(e.target.value)} />

        <label className="form-label fw-semibold" htmlFor="members">Add Members</label>
        <div className="member-picker">
          {members.map((member) => (
            <span key={member._id} className="member-chip">
              <Avatar src={member.avatar} name={member.name} size={24} />
              {member.name.split(' ')[0]}
              <button type="button" aria-label={`Remove ${member.name}`}
                onClick={() => setMembers(members.filter((item) => item._id !== member._id))}><FaTimes /></button>
            </span>
          ))}
          <input id="members" placeholder="Search users…" value={term} autoComplete="off"
            onChange={(e) => setTerm(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
        </div>

        {found.map((person) => (
          <button type="button" key={person._id} className="user-card w-100 text-start text-reset"
            onClick={() => { setMembers([...members, person]); setTerm('') }}>
            <Avatar src={person.avatar} name={person.name} size={38} />
            <span className="min-w-0">
              <b className="d-block text-truncate">{person.name}</b>
              <small className="d-block text-truncate text-muted">{person.email}</small>
            </span>
          </button>
        ))}

        <p className="small text-muted mt-2">Choose at least 2 people. You will be the group admin.</p>

        <button className="btn btn-primary w-100 py-2" disabled={busy || !groupName.trim() || members.length < 2}>
          {busy ? 'Creating…' : <>Create Group <FaArrowRight className="ms-1" /></>}
        </button>
      </form>
    </section>
  )
}

export default CreateGroup
