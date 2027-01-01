import React, { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FaArrowLeft, FaEllipsisV } from 'react-icons/fa'
import ChatContext from '../context/chat/ChatContext'
import useMessages from '../hooks/useMessages'
import { dayLabel, lastSeenText } from '../utils/format'
import Avatar from './Avatar'
import MessageBubble from './MessageBubble'
import MessageInput from './MessageInput'
import ChatInfo from './ChatInfo'
import './ChatWindow.css'

const ChatWindow = ({ chat, backTo }) => {
  const { details, typingNames } = useContext(ChatContext)
  const { messages, hasMore, loading, loadOlder, addMessage } = useMessages(chat._id)
  const [showInfo, setShowInfo] = useState(false)
  const [editing, setEditing] = useState(null)

  const info = details(chat)
  const typing = typingNames(chat)

  const list = useRef(null)
  // follow new messages only while the reader is at the bottom
  const atBottom = useRef(true)
  const beforeOlder = useRef(null)

  useLayoutEffect(() => {
    const box = list.current

    if (beforeOlder.current !== null) {
      box.scrollTop = box.scrollHeight - beforeOlder.current
      beforeOlder.current = null
    } else if (atBottom.current) {
      box.scrollTop = box.scrollHeight
    }
  }, [messages])

  useEffect(() => {
    if (atBottom.current) list.current.scrollTop = list.current.scrollHeight
  }, [typing.length])

  const handleScroll = () => {
    const box = list.current
    atBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < 120
  }

  const handleOlder = () => {
    beforeOlder.current = list.current.scrollHeight - list.current.scrollTop
    loadOlder()
  }

  // pictures change the height after they load
  const handleImageLoad = () => {
    if (atBottom.current) list.current.scrollTop = list.current.scrollHeight
  }

  const sent = (message) => {
    atBottom.current = true
    addMessage(message)
  }

  let status = info.online ? 'Online' : lastSeenText(info.lastSeen)
  if (chat.blocked) status = ''
  if (chat.isGroup) status = `${chat.members.length} members`
  if (typing.length) status = chat.isGroup ? `${typing.join(', ')} typing…` : 'typing…'

  return (
    <section className="chat-window">
      <div className="chat-column">
        <header className="chat-header">
          <Link to={backTo} className="icon-btn" aria-label="Back"><FaArrowLeft /></Link>
          <button className="chat-title" onClick={() => setShowInfo(true)}>
            <Avatar src={info.avatar} name={info.name} group={info.isGroup} online={info.online} />
            <span className="min-w-0">
              <b className="d-block text-truncate">{info.name}</b>
              <small className={`d-block text-truncate ${typing.length ? 'typing-text' : 'text-muted'}`}>{status}</small>
            </span>
          </button>
          <button className="icon-btn" onClick={() => setShowInfo(!showInfo)} aria-label="Chat details" title="Chat details">
            <FaEllipsisV />
          </button>
        </header>

        {chat.isGroup && (
          <button className="member-strip" onClick={() => setShowInfo(true)} aria-label="View members">
            <span className="member-stack">
              {chat.members.slice(0, 5).map((member) => (
                <Avatar key={member._id} src={member.avatar} name={member.name} size={28} />
              ))}
            </span>
            <span>View members</span>
          </button>
        )}

        <div className="message-list" ref={list} onScroll={handleScroll} onLoad={handleImageLoad}>
          {hasMore && <button className="btn btn-soft btn-sm align-self-center" onClick={handleOlder}>Load older messages</button>}
          {loading && <div className="spinner-border spinner-border-sm text-primary align-self-center"></div>}
          {!loading && !messages.length && <p className="system-note">No messages yet. Say hello 👋</p>}

          {messages.map((message, index) => {
            const newDay = index === 0 || dayLabel(messages[index - 1].createdAt) !== dayLabel(message.createdAt)
            return (
              <React.Fragment key={message._id}>
                {newDay && <div className="day-divider">{dayLabel(message.createdAt)}</div>}
                {message.type === 'system'
                  ? <p className="system-note">{message.content}</p>
                  : <MessageBubble message={message} chat={chat} onEdit={setEditing} />}
              </React.Fragment>
            )
          })}

          {typing.length > 0 && <div className="typing-bubble" aria-label="Typing"><i></i><i></i><i></i></div>}
        </div>

        <MessageInput key={editing?._id || 'new'} chat={chat} editing={editing} onDone={() => setEditing(null)} onSent={sent} />
      </div>

      {showInfo && <ChatInfo chat={chat} messages={messages} onClose={() => setShowInfo(false)} />}
    </section>
  )
}

export default ChatWindow
