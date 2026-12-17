import React, { createContext, useContext, useEffect, useState } from 'react'
import { api, clearAuthToken, fetchAuthConfig, getAuthToken, resolveAvatarUrl, setAuthToken, type AuthConfig } from '../api'
import type { User } from '../types'
import { getGuestDeviceInfo } from '../utils/fingerprint'

const USER_KEY = 'weave_user'

interface AuthContextType {
  currentUser: User | null
  isLoading: boolean
  isLoginModalOpen: boolean
  openLoginModal: () => void
  closeLoginModal: () => void
  ssoError: string | null
  setSsoError: (err: string | null) => void
  authConfig: AuthConfig | null
  ssoLogin: (ticket: string) => Promise<boolean>
  emailCodeLogin: (email: string, code: string) => Promise<boolean>
  updateGuestName: (name: string) => Promise<boolean>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false)
  const [ssoError, setSsoError] = useState<string | null>(null)
  const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null)

  const openLoginModal = () => setIsLoginModalOpen(true)
  const closeLoginModal = () => setIsLoginModalOpen(false)

  const ssoLogin = async (ticket: string) => {
    try {
      setSsoError(null)
      const res = await api.ssoCallback(ticket)
      const user = { ...res.user, avatar: resolveAvatarUrl(res.user.avatar) }
      setAuthToken(res.token)
      sessionStorage.setItem(USER_KEY, JSON.stringify(user))
      setCurrentUser(user)
      closeLoginModal()
      return true
    } catch (err) {
      console.error('SSO 登录失败:', err)
      setSsoError(err instanceof Error ? err.message : '单点登录认证失败')
      return false
    }
  }

  const emailCodeLogin = async (email: string, code: string) => {
    try {
      setSsoError(null)
      const res = await api.verifyCode(email, code)
      setAuthToken(res.token)
      sessionStorage.setItem(USER_KEY, JSON.stringify(res.user))
      setCurrentUser(res.user)
      closeLoginModal()
      return true
    } catch (err) {
      console.error('验证码登录失败:', err)
      throw err
    }
  }

  const initGuestUser = async (): Promise<User> => {
    const guest = getGuestDeviceInfo()
    const customName = guest.displayName
    try {
      const res = await api.login({ userId: guest.guestId, name: customName })
      setAuthToken(res.token)
      sessionStorage.setItem(USER_KEY, JSON.stringify(res.user))
      setCurrentUser(res.user)
      return res.user
    } catch (err) {
      console.error('Failed to init guest user on backend:', err)
      const fallback: User = {
        id: guest.guestId,
        name: customName,
        avatar: `https://api.dicebear.com/7.x/identicon/svg?seed=${guest.guestId}`,
        color: '#6366f1',
      }
      sessionStorage.setItem(USER_KEY, JSON.stringify(fallback))
      setCurrentUser(fallback)
      return fallback
    }
  }

  const updateGuestName = async (name: string): Promise<boolean> => {
    const cleanName = name.trim()
    if (!cleanName || !currentUser || !currentUser.id.startsWith('guest-')) {
      return false
    }

    try {
      const res = await api.updateGuestName(cleanName)
      setAuthToken(res.token)
      sessionStorage.setItem(USER_KEY, JSON.stringify(res.user))
      setCurrentUser(res.user)
      return true
    } catch (err) {
      console.error('Failed to update guest name on backend:', err)
      const updated: User = { ...currentUser, name: cleanName }
      sessionStorage.setItem(USER_KEY, JSON.stringify(updated))
      setCurrentUser(updated)
      return true
    }
  }

  const logout = async () => {
    clearAuthToken()
    sessionStorage.removeItem(USER_KEY)
    await initGuestUser()
  }

  useEffect(() => {
    const initAuth = async () => {
      setIsLoading(true)
      try {
        // 完全作废历史无鉴权由用户选择存储在 localStorage 中的用户信息
        try {
          const legacyKeys = [
            'weave_user',
            'currentUser',
            'user',
            'weave_current_user',
            'weave_selected_user',
            'selected_user',
            'weave_guest_custom_name',
          ]
          for (const key of legacyKeys) {
            localStorage.removeItem(key)
          }
        } catch {
          // ignore
        }

        const cfg = await fetchAuthConfig()
        setAuthConfig(cfg)

        // 1. 优先检查 URL 是否携带 Timeway SSO 传递的 ticket
        const urlParams = new URLSearchParams(window.location.search)
        const ticket = urlParams.get('ticket')
        if (ticket) {
          try {
            const res = await api.ssoCallback(ticket)
            const user = { ...res.user, avatar: resolveAvatarUrl(res.user.avatar) }
            setAuthToken(res.token)
            sessionStorage.setItem(USER_KEY, JSON.stringify(user))
            setCurrentUser(user)

            urlParams.delete('ticket')
            const restQuery = urlParams.toString()
            const cleanUrl = window.location.pathname + (restQuery ? `?${restQuery}` : '') + window.location.hash
            window.history.replaceState({}, '', cleanUrl)

            setIsLoading(false)
            return
          } catch (err) {
            console.error('SSO 换票登录失败:', err)
            setSsoError(err instanceof Error ? err.message : '单点登录校验失败')
          }
        }

        // 2. 检查现有 token 是否已登录正式账号
        const token = getAuthToken()
        if (token) {
          try {
            const me = await api.getMe()
            if (!me.id.startsWith('guest-')) {
              const user = { ...me, avatar: resolveAvatarUrl(me.avatar) }
              setCurrentUser(user)
              sessionStorage.setItem(USER_KEY, JSON.stringify(user))
              setIsLoading(false)
              return
            }
          } catch {
            clearAuthToken()
            sessionStorage.removeItem(USER_KEY)
          }
        }

        // 3. 无正式会话时，基于浏览器指纹以匿名访客身份进入
        await initGuestUser()
      } catch (err) {
        console.error('Failed to initialize auth:', err)
      } finally {
        setIsLoading(false)
      }
    }

    initAuth()
  }, [])

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isLoading,
        isLoginModalOpen,
        openLoginModal,
        closeLoginModal,
        ssoError,
        setSsoError,
        authConfig,
        ssoLogin,
        emailCodeLogin,
        updateGuestName,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
