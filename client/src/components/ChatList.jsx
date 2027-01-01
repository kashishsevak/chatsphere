import React, { useContext, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { FaSearch, FaPlus, FaBellSlash } from 'react-icons/fa'
import ChatContext from '../context/chat/ChatContext'
import UserContext from '../context/user/UserContext'
import useUserSearch from '../hooks/useUserSearch'
import { preview } from '../utils/chat'
import { listTime } from '../utils/format'
import Avatar from './Avatar'
import ChatMenu from './ChatMenu'
import NotificationBell from './NotificationBell'
import ThemeToggle from './ThemeToggle'
import './ChatList.css'

const ChatRow = ({ chat, to, active }) => {
  const { details, typingNames } = useContext(ChatContext)
  const { user } = useContext(UserContext)
  const info = details(chat)
  const message = chat.latestMessage
  const typing = typingNames(chat)

  let text = preview(message)

  if (message && message.type !== 'system') {
    if (message.sender?._id === user._id) text = `You: ${text}`
    else if (chat.isGroup) text = `${message.sender?.name.split(' ')[0]}: ${text}`
  }

  return (
    <div className="chat-item">
    <Link to={to} className={`chat-row ${active ? 'active' : ''}`}>
      <Avatar src={info.avatar} name={info.name} group={info.isGroup} online={info.online} />
      <span className="flex-grow-1 min-w-0">
        <span className="d-flex justify-content-between gap-2">
          <b className="text-truncate">
            {info.name}
            {user.muted.includes(info.id) && <FaBellSlash className="ms-1 text-muted small" title="Muted" />}
          </b>
          {message && <small className={`flex-shrink-0 ${chat.unread ? 'unread-time' : 'text-muted'}`}>{listTime(message.createdAt)}</small>}
        </span>
        <span className="d-flex justify-content-between gap-2">
          {typing.length
            ? <small className="typing-text text-truncate">typing…</small>
            : <small className="text-muted text-truncate">{text}</small>}
          {chat.unread > 0 && <span className="unread-count">{chat.unread > 99 ? '99+' : chat.unread}</span>}
        </span>
      </span>
    </Link>
    <ChatMenu chat={chat} active={active} />
    </div>
  )
}

const ChatList = ({ groupsOnly, blockedOnly }) => {
  const { chats, loaded, details, openDirectChat } = useContext(ChatContext)
  const { user } = useContext(UserContext)
  const { chatId } = useParams()
  const [term, setTerm] = useState('')
  const [tab, setTab] = useState('All')
  // people who are not in my list yet can be found from the same box
  const { users } = useUserSearch(blockedOnly || groupsOnly || tab === 'Groups' ? '' : term)

  const search = term.trim().toLowerCase()
  const list = chats
    .filter((chat) => !!chat.blockedByMe === !!blockedOnly)
    .filter((chat) => !groupsOnly || chat.isGroup)
    .filter((chat) => tab === 'All' || chat.isGroup === (tab === 'Groups'))
    .filter((chat) => details(chat).name.toLowerCase().includes(search))

  const listed = new Set(list.map((chat) => details(chat).id))
  const people = users.filter((person) => !listed.has(person._id))

  return (
    <aside className="chat-list">
      <header className="chat-list-header">
        <h1>{blockedOnly ? 'Blocked Users' : groupsOnly ? 'Groups' : 'Chats'}</h1>
        <div className="d-flex">
          <Link to="/groups/new" className="icon-btn" title="New group" aria-label="New group"><FaPlus /></Link>
          <ThemeToggle />
          <NotificationBell />
          <Link to="/profile" className="ms-1 chat-list-me" aria-label="My profile">
            <Avatar src={user.avatar} name={user.name} size={38} online />
          </Link>
        </div>
      </header>

      <div className="search-box mx-3 mb-2">
        <FaSearch />
        <input type="search" value={term} onChange={(e) => setTerm(e.target.value)}
          placeholder={groupsOnly ? 'Search groups…' : 'Search users or chats…'} aria-label="Search" />
      </div>

      {!groupsOnly && !blockedOnly && (
        <div className="filter-tabs px-3 pb-2" role="group" aria-label="Filter chats">
          {['All', 'Direct', 'Groups'].map((name) => (
            <button key={name} className={tab === name ? 'active' : ''} aria-pressed={tab === name} onClick={() => setTab(name)}>
              {name}
            </button>
          ))}
        </div>
      )}

      <div className="chat-list-body">
        {!loaded && <div className="text-center p-4"><div className="spinner-border spinner-border-sm text-primary"></div></div>}

        {list.map((chat) => (
          <ChatRow key={chat._id} chat={chat} active={chat._id === chatId}
            to={`/${blockedOnly ? 'blocked' : groupsOnly ? 'groups' : 'chat'}/${chat._id}`} />
        ))}

        {loaded && !list.length && !people.length && (
          <div className="text-center text-muted p-4 small">
            {blockedOnly ? 'No blocked conversations. Unblock people here or in Settings.' : search ? 'Nothing matches your search.' : tab !== 'All' ? `No ${tab.toLowerCase()} chats yet.` : groupsOnly
              ? <>No groups yet. <Link to="/groups/new">Create one</Link></>
              : <>No chats yet. <Link to="/search">Find someone</Link></>}
          </div>
        )}

        {people.length > 0 && <h6 className="px-3 pt-3 small text-muted">PEOPLE</h6>}
        {people.map((person) => (
          <button key={person._id} className="chat-row" onClick={() => { setTerm(''); openDirectChat(person._id) }}>
            <Avatar src={person.avatar} name={person.name} online={person.isOnline} />
            <span className="min-w-0">
              <b className="d-block text-truncate">{person.name}</b>
              <small className="d-block text-truncate text-muted">{person.email}</small>
            </span>
          </button>
        ))}
      </div>
    </aside>
  )
}

export default ChatList
