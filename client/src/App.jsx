import React, { useContext } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { ToastContainer } from 'react-toastify'
import UserContext from './context/user/UserContext'
import ChatContextProvider from './context/chat/ChatContextProvider'
import AppLayout from './components/AppLayout'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Chats from './pages/Chats'
import Search from './pages/Search'
import CreateGroup from './pages/CreateGroup'
import Profile from './pages/Profile'
import Settings from './pages/Settings'

const GuestOnly = () => {
  const { user } = useContext(UserContext)
  return user ? <Navigate to="/" replace /> : <Outlet />
}

const Private = () => {
  const { user } = useContext(UserContext)

  if (!user) return <Navigate to="/login" replace />

  return (
    <ChatContextProvider key={user._id}>
      <AppLayout />
    </ChatContextProvider>
  )
}

const App = () => {
  const { loading, theme } = useContext(UserContext)

  if (loading) {
    return (
      <div className="page-loader">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading</span>
        </div>
      </div>
    )
  }

  return (
    <>
      <Routes>
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Route>
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route element={<Private />}>
          <Route path="/" element={<Chats />} />
          <Route path="/chat/:chatId" element={<Chats />} />
          <Route path="/groups" element={<Chats groupsOnly />} />
          <Route path="/groups/new" element={<CreateGroup />} />
          <Route path="/groups/:chatId" element={<Chats groupsOnly />} />
          <Route path="/blocked" element={<Chats blockedOnly />} />
          <Route path="/blocked/:chatId" element={<Chats blockedOnly />} />
          <Route path="/search" element={<Search />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastContainer position="top-right" autoClose={3500} theme={theme} />
    </>
  )
}

export default App
