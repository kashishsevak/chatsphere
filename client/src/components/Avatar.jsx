import React from 'react'
import { FaUsers } from 'react-icons/fa'
import './Avatar.css'

const Avatar = ({ src, name = '', online, group, size = 44 }) => (
  <span className="user-avatar" style={{ width: size, height: size, fontSize: size * 0.4 }}>
    {src
      ? <img src={src} alt="" />
      : group ? <FaUsers /> : name.charAt(0).toUpperCase()}
    {online && <span className="online-dot" title="Online"></span>}
  </span>
)

export default Avatar
