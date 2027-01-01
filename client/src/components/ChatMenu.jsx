import React, { useContext, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import { FaEllipsisV } from 'react-icons/fa'
import apiInstance, { errorMessage } from '../api/apiInstance'
import ChatContext from '../context/chat/ChatContext'
import UserContext from '../context/user/UserContext'

const ChatMenu = ({ chat, active }) => {
  const { details, loadChats } = useContext(ChatContext)
  const { refreshUser } = useContext(UserContext)
  const navigate = useNavigate()
  const [at, setAt] = useState(null)
  const info = details(chat)

  useEffect(() => {
    if (!at) return
    const close = (e) => { if (e.type !== 'keydown' || e.key === 'Escape') setAt(null) }
    const events = ['click', 'keydown', 'resize']
    events.forEach((name) => window.addEventListener(name, close))
    return () => events.forEach((name) => window.removeEventListener(name, close))
  }, [at])

  const open = (e) => {
    e.stopPropagation()
    const box = e.currentTarget.getBoundingClientRect()
    setAt(at ? null : { top: Math.min(box.bottom, window.innerHeight - 140), left: Math.max(8, box.right - 190) })
  }

  const run = async (question, request, after) => {
    if (!window.confirm(question)) return
    try {
      const res = await request()
      toast.success(res.data.message)
      await Promise.all([loadChats(), refreshUser()])
      after?.()
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  const block = () => run(
    chat.blockedByMe ? `Unblock ${info.name}?` : `Block ${info.name}?`,
    () => apiInstance.put(`/user/${info.id}/block`),
    () => active && navigate(`/${chat.blockedByMe ? 'chat' : 'blocked'}/${chat._id}`)
  )

  return (
    <>
      <button type="button" className="icon-btn chat-menu-btn" onClick={open} aria-label={`Options for ${info.name}`} aria-expanded={!!at}>
        <FaEllipsisV />
      </button>
      {at && createPortal(
        <div className="chat-menu" style={at}>
          <button onClick={() => run('Clear this conversation for you? Important messages are kept.', () => apiInstance.post(`/chat/${chat._id}/clear`))}>Clear Conversation</button>
          <button onClick={() => run('Delete this chat from your list?', () => apiInstance.delete(`/chat/${chat._id}`))}>Delete Chat</button>
          {!chat.isGroup && <button className="danger" onClick={block}>{chat.blockedByMe ? 'Unblock User' : 'Block User'}</button>}
        </div>,
        document.body
      )}
    </>
  )
}

export default ChatMenu
