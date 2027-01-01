import React, { useContext, useEffect, useState } from 'react'
import { FaSearch, FaTimes } from 'react-icons/fa'
import apiInstance, { errorMessage } from '../api/apiInstance'
import ChatContext from '../context/chat/ChatContext'
import useUserSearch from '../hooks/useUserSearch'
import Avatar from '../components/Avatar'
import './Search.css'

// registered users, with search and online filters
// every email has an "@", so searching for it lists users (the API returns 20 at most)
const LIMIT = 20
const Search = () => {
  const [term, setTerm] = useState('')
  const [tab, setTab] = useState('All')
  const [users, setUsers] = useState(null)
  const [error, setError] = useState('')
  const { openDirectChat, socket, syncKey, chats } = useContext(ChatContext)

  // block changes arrive with the chat list, so reload then too
  const blockState = chats.filter((chat) => chat.blocked).length

  useEffect(() => {
    let ignore = false

    apiInstance.get('/user', { params: { search: '@' } })
      .then((res) => {
        if (ignore) return
        setUsers(res.data.users)
        setError('')
      })
      .catch((err) => !ignore && setError(errorMessage(err)))

    return () => { ignore = true }
  }, [syncKey, blockState])

  useEffect(() => {
    if (!socket) return

    const update = (isOnline) => ({ userId }) => {
      setUsers((old) => old && old.map((person) => person._id === userId ? { ...person, isOnline } : person))
    }
    const online = update(true)
    const offline = update(false)

    socket.on('user_online', online)
    socket.on('user_offline', offline)

    return () => {
      socket.off('user_online', online)
      socket.off('user_offline', offline)
    }
  }, [socket])

  // typing searches all users on the server, not only the ones listed
  const result = useUserSearch(term)
  const searching = Boolean(term.trim())
  // live status for search results comes from the chat list
  const live = new Map(chats.flatMap((chat) => chat.members).map((member) => [member._id, member.isOnline]))
  const matches = searching
    ? result.users.map((person) => ({ ...person, isOnline: live.get(person._id) ?? person.isOnline }))
    : users || []
  const waiting = searching ? result.searching : !users && !error
  const problem = searching ? result.error : error
  const online = matches.filter((person) => person.isOnline)
  const lists = { All: matches, Online: online, Offline: matches.filter((person) => !person.isOnline) }
  const shown = lists[tab]

  return (
    <section className="panel-page">
      <h1 className="page-title">Users</h1>

      <div className="search-box search-large">
        <FaSearch />
        <input type="search" placeholder="Search by name or email" aria-label="Search users"
          value={term} onChange={(e) => setTerm(e.target.value)} />
        {term && <button className="icon-btn" onClick={() => setTerm('')} aria-label="Clear search"><FaTimes /></button>}
      </div>

      <div className="filter-tabs my-3" role="group" aria-label="Filter users">
        {Object.entries(lists).map(([name, list]) => (
          <button key={name} className={tab === name ? 'active' : ''} aria-pressed={tab === name} onClick={() => setTab(name)}>
            {name} ({list.length})
          </button>
        ))}
      </div>

      <div aria-live="polite">
        {problem && <div className="alert alert-danger">{problem}</div>}
        {waiting && <div className="spinner-border spinner-border-sm text-primary"></div>}
        {!waiting && !problem && !shown.length && <p className="text-muted">No users found.</p>}
        {matches.length === LIMIT && <p className="small text-muted">Showing {LIMIT} users. Search by name or email to find others.</p>}
      </div>

      <div className="user-grid">
        {shown.map((person) => (
          <div key={person._id} className="user-card">
            <Avatar src={person.avatar} name={person.name} online={person.isOnline} size={52} />
            <div className="flex-grow-1 min-w-0">
              <b className="d-block text-truncate">{person.name}</b>
              <small className="d-block text-truncate text-muted">{person.email}</small>
              <small className={person.isOnline ? 'status-online' : 'text-muted'}>{person.isOnline ? '● Online' : '○ Offline'}</small>
            </div>
            <button className="btn btn-primary" onClick={() => openDirectChat(person._id)}>Chat</button>
          </div>
        ))}
      </div>
    </section>
  )
}

export default Search
