import React, { useContext } from 'react'
import { useParams } from 'react-router-dom'
import { FaCommentAlt, FaHeart } from 'react-icons/fa'
import ChatContext from '../context/chat/ChatContext'
import ChatList from '../components/ChatList'
import ChatWindow from '../components/ChatWindow'
import './Chats.css'

// dashboard: chat list on the left, the open conversation on the right
const Chats = ({ groupsOnly, blockedOnly }) => {
  const { chatId } = useParams()
  const { chats, loaded } = useContext(ChatContext)
  const chat = chats.find((item) => item._id === chatId)

  return (
    <div className={`chats-page ${chatId ? 'has-chat' : ''}`}>
      <ChatList groupsOnly={groupsOnly} blockedOnly={blockedOnly} />

      {chat
        ? <ChatWindow key={chat._id} chat={chat} backTo={blockedOnly ? '/blocked' : groupsOnly ? '/groups' : '/'} />
        : (
          <section className="chat-empty">
            <div className="chat-empty-art"><FaCommentAlt /></div>
            <h2>{chatId && loaded ? 'This chat is not available' : 'Select a chat to start messaging'}</h2>
            <FaHeart className="chat-empty-heart" />
          </section>
        )}
    </div>
  )
}

export default Chats
