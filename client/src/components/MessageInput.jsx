import React, { lazy, Suspense, useContext, useEffect, useRef, useState } from 'react'
import { toast } from 'react-toastify'
import { FaRegSmile, FaPaperclip, FaPaperPlane, FaTimes, FaCheck } from 'react-icons/fa'
import apiInstance, { errorMessage } from '../api/apiInstance'
import ChatContext from '../context/chat/ChatContext'
import UserContext from '../context/user/UserContext'
import { MAX_FILE_SIZE } from '../utils/format'
import './MessageInput.css'

// the emoji list is large, so it is downloaded on first use
const EmojiPicker = lazy(() => import('emoji-picker-react'))

const MessageInput = ({ chat, editing, onDone, onSent }) => {
  const { socket, details } = useContext(ChatContext)
  const { user, setUser, theme } = useContext(UserContext)

  const [text, setText] = useState(editing?.content || '')
  const [file, setFile] = useState(null)
  const [emoji, setEmoji] = useState(false)
  const [busy, setBusy] = useState(false)

  const input = useRef(null)
  const typingTimer = useRef(null)
  const lastTyping = useRef(0)

  const stopTyping = () => {
    clearTimeout(typingTimer.current)
    if (!lastTyping.current) return
    lastTyping.current = 0
    socket?.emit('stop_typing', { chatId: chat._id })
  }

  const stopRef = useRef(stopTyping)
  useEffect(() => { stopRef.current = stopTyping })
  useEffect(() => () => stopRef.current(), [])

  useEffect(() => {
    if (editing) input.current?.focus()
  }, [editing])

  if (chat.blocked) {
    const other = details(chat)
    const byMe = user.blocked.includes(other.id)

    const unblock = async () => {
      try {
        const res = await apiInstance.put(`/user/${other.id}/block`)
        setUser(res.data.user)
      } catch (error) {
        toast.error(errorMessage(error))
      }
    }

    return (
      <div className="blocked-note">
        {byMe ? `You blocked ${other.name}.` : "You can't reply to this conversation."}
        {byMe && <button className="btn btn-soft btn-sm ms-2" onClick={unblock}>Unblock</button>}
      </div>
    )
  }

  const handleChange = (e) => {
    setText(e.target.value)

    if (editing) return

    if (!e.target.value) return stopTyping()

    if (Date.now() - lastTyping.current > 2000) {
      lastTyping.current = Date.now()
      socket?.emit('typing', { chatId: chat._id })
    }

    clearTimeout(typingTimer.current)
    typingTimer.current = setTimeout(stopTyping, 1500)
  }

  const chooseFile = (e) => {
    const chosen = e.target.files[0]
    e.target.value = ''

    if (!chosen) return

    if (chosen.size > MAX_FILE_SIZE) {
      toast.error('File is too large (5 MB max).')
      return
    }

    setFile(chosen)
  }

  const send = async () => {
    const content = text.trim()

    if (busy || (!content && !file)) return

    setBusy(true)

    try {
      if (editing) {
        const res = await apiInstance.patch(`/message/${editing._id}`, { content })
        onSent(res.data.data)
        onDone()
        return
      }

      if (file) {
        const form = new FormData()
        form.append('chatId', chat._id)
        form.append('content', content)
        form.append('file', file)
        const res = await apiInstance.post('/message', form)
        onSent(res.data.data)
      } else {
        if (!socket?.connected) throw new Error('You are offline. Try again once reconnected.')

        const reply = await socket.timeout(10000).emitWithAck('send_message', { chatId: chat._id, content })
        if (!reply.success) throw new Error(reply.message)
        onSent(reply.data)
      }

      stopTyping()
      setText('')
      setFile(null)
      setEmoji(false)
    } catch (error) {
      // the typed text stays in the box so nothing is lost
      toast.error(error.response ? errorMessage(error) : error.message)
    } finally {
      setBusy(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
    }
    if (e.key === 'Escape' && editing) onDone()
  }

  return (
    <div className="composer">
      {emoji && (
        <Suspense fallback={<div className="p-3 small text-muted">Loading emoji…</div>}>
          <EmojiPicker width="100%" height={320} theme={theme} emojiStyle="native" previewConfig={{ showPreview: false }}
            onEmojiClick={(picked) => setText((old) => old + picked.emoji)} />
        </Suspense>
      )}

      {editing && (
        <div className="composer-chip">
          Editing message
          <button className="icon-btn" onClick={onDone} aria-label="Cancel editing"><FaTimes /></button>
        </div>
      )}

      {file && (
        <div className="composer-chip">
          <span className="text-truncate"><FaPaperclip className="me-1" />{file.name}</span>
          <button className="icon-btn" onClick={() => setFile(null)} aria-label="Remove file"><FaTimes /></button>
        </div>
      )}

      <div className="d-flex align-items-end gap-2">
        <div className="composer-box">
          <button className="icon-btn" onClick={() => setEmoji(!emoji)} aria-label="Emoji" aria-pressed={emoji}><FaRegSmile /></button>
          <textarea ref={input} rows={Math.min(text.split('\n').length, 4)} value={text} maxLength="4000"
            placeholder="Type a message…" aria-label="Message" onChange={handleChange} onKeyDown={handleKeyDown} />
          {!editing && (
            <label className="icon-btn" title="Attach image or file">
              <FaPaperclip />
              <input type="file" className="visually-hidden" onChange={chooseFile} aria-label="Attach file" />
            </label>
          )}
        </div>

        <button className="send-btn" onClick={send} disabled={busy || (!text.trim() && !file)} aria-label={editing ? 'Save' : 'Send'}>
          {busy ? <span className="spinner-border spinner-border-sm"></span> : editing ? <FaCheck /> : <FaPaperPlane />}
        </button>
      </div>
    </div>
  )
}

export default MessageInput
