import React, { lazy, Suspense, useContext, useEffect, useRef, useState } from 'react'
import { toast } from 'react-toastify'
import { FaCheck, FaCheckDouble, FaPen, FaTrash, FaFileAlt, FaDownload, FaBan, FaRegSmile, FaPlus, FaStar, FaRegStar } from 'react-icons/fa'
import apiInstance, { errorMessage } from '../api/apiInstance'
import UserContext from '../context/user/UserContext'
import { receipt } from '../utils/chat'
import { clock } from '../utils/format'
import Avatar from './Avatar'
import './MessageBubble.css'

const labels = { sent: 'Sent', delivered: 'Delivered', seen: 'Seen' }
const quickEmojis = ['👍', '❤️', '😂', '😮', '😢', '🙏']

// the "+" button opens every emoji, downloaded on first use
const EmojiPicker = lazy(() => import('emoji-picker-react'))

const MessageBubble = ({ message, chat, onEdit }) => {
  const { user, theme } = useContext(UserContext)
  const mine = message.sender._id === user._id
  const canDelete = mine || (chat.isGroup && chat.admins.includes(user._id))
  const state = mine && receipt(message)

  // '' closed, 'quick' six emojis, 'all' full picker
  const [picker, setPicker] = useState('')
  const pickerBox = useRef(null)

  const reactions = message.reactions || []
  const myReaction = reactions.find((item) => item.user === user._id)?.emoji

  // one pill per emoji with the names of the people who chose it
  const groups = Map.groupBy(reactions, (item) => item.emoji)
  const nameOf = (id) => id === user._id ? 'You' : chat.members.find((member) => member._id === id)?.name || 'Former member'

  useEffect(() => {
    if (!picker) return

    pickerBox.current?.scrollIntoView({ block: 'nearest' })

    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !pickerBox.current?.contains(e.target)) setPicker('')
    }

    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)

    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [picker])

  const react = async (emoji) => {
    setPicker('')

    try {
      await apiInstance.put(`/message/${message._id}/reaction`, { emoji })
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  const toggleImportant = async () => {
    try {
      await apiInstance.put(`/message/${message._id}/important`)
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  const remove = async () => {
    if (!window.confirm('Delete this message for everyone?')) return

    try {
      await apiInstance.delete(`/message/${message._id}`)
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  return (
    <div className={`message-row ${mine ? 'mine' : ''}`}>
      {chat.isGroup && !mine && <Avatar src={message.sender.avatar} name={message.sender.name} size={32} />}

      <div className="message-wrap">
        {chat.isGroup && !mine && <small className="message-sender">{message.sender.name}</small>}

        <div className="message-bubble">
          {message.isDeleted && <i className="text-muted"><FaBan className="me-1" />Message deleted</i>}

          {message.type === 'image' && (
            <a href={message.fileUrl} target="_blank" rel="noreferrer">
              <img src={message.fileUrl} alt={message.fileName || 'Shared'} className="message-image" />
            </a>
          )}

          {message.type === 'file' && (
            <a className="message-file" href={message.fileUrl} target="_blank" rel="noreferrer" download={message.fileName}>
              <FaFileAlt />
              <span className="text-truncate">{message.fileName}</span>
              <FaDownload />
            </a>
          )}

          {message.content && <span className="message-text">{message.content}</span>}

          <span className="message-meta">
            {message.isEdited && !message.isDeleted && <span>edited</span>}
            {message.important && <FaStar title="Important" aria-label="Important" />}
            <span>{clock(message.createdAt)}</span>
            {mine && !message.isDeleted && (
              <span className={`tick ${state}`} title={labels[state]} role="img" aria-label={labels[state]}>
                {state === 'sent' ? <FaCheck /> : <FaCheckDouble />}
              </span>
            )}
          </span>
        </div>

        {!message.isDeleted && groups.size > 0 && (
          <div className="reaction-list">
            {[...groups].map(([emoji, list]) => {
              const names = list.map((item) => nameOf(item.user)).join(', ')

              return (
                <button key={emoji} className={`reaction-pill ${emoji === myReaction ? 'mine' : ''}`}
                  disabled={chat.blocked} onClick={() => react(emoji)} title={names}
                  aria-label={`${emoji} ${names}`} aria-pressed={emoji === myReaction}>
                  {emoji}{list.length > 1 && <span>{list.length}</span>}
                </button>
              )
            })}
          </div>
        )}

        {picker && (
          <div className="reaction-picker" ref={pickerBox}>
            {picker === 'quick'
              ? (
                <div className="reaction-quick">
                  {quickEmojis.map((emoji) => (
                    <button key={emoji} className={emoji === myReaction ? 'mine' : ''} onClick={() => react(emoji)}
                      aria-label={`React ${emoji}`}>{emoji}</button>
                  ))}
                  <button onClick={() => setPicker('all')} aria-label="More emojis"><FaPlus /></button>
                </div>
              )
              : (
                <Suspense fallback={<div className="p-2 small text-muted">Loading emoji…</div>}>
                  <EmojiPicker width={280} height={320} theme={theme} emojiStyle="native" previewConfig={{ showPreview: false }}
                    onEmojiClick={(picked) => react(picked.emoji)} />
                </Suspense>
              )}
          </div>
        )}
      </div>

      {!message.isDeleted && (
        <span className="message-actions">
          {!chat.blocked && (
            <button className="icon-btn" onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setPicker(picker ? '' : 'quick')} aria-label="React to message" title="React"><FaRegSmile /></button>
          )}
          <button className="icon-btn" onClick={toggleImportant} aria-pressed={!!message.important}
            aria-label={message.important ? 'Unmark important' : 'Mark as important'} title={message.important ? 'Unmark important' : 'Mark as important'}>
            {message.important ? <FaStar /> : <FaRegStar />}
          </button>
          {mine && <button className="icon-btn" onClick={() => onEdit(message)} aria-label="Edit message" title="Edit"><FaPen /></button>}
          {canDelete && <button className="icon-btn" onClick={remove} aria-label="Delete message" title="Delete"><FaTrash /></button>}
        </span>
      )}
    </div>
  )
}

export default MessageBubble
