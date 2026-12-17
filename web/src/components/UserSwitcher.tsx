import React, { useState } from 'react'
import { Menu } from '@base-ui/react'
import { Check, Edit3, LogIn, LogOut, User as UserIcon, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { UserAvatar } from './UserAvatar'

export const UserSwitcher: React.FC = () => {
  const { currentUser, updateGuestName, logout, openLoginModal, authConfig } = useAuth()

  if (!currentUser) return null

  return (
    <UserSwitcherInner
      key={`${currentUser.id}-${currentUser.name}`}
      currentUser={currentUser}
      updateGuestName={updateGuestName}
      logout={logout}
      openLoginModal={openLoginModal}
      ssoEnabled={!!authConfig?.ssoEnabled}
    />
  )
}

interface UserSwitcherInnerProps {
  currentUser: NonNullable<ReturnType<typeof useAuth>['currentUser']>
  updateGuestName: ReturnType<typeof useAuth>['updateGuestName']
  logout: ReturnType<typeof useAuth>['logout']
  openLoginModal: ReturnType<typeof useAuth>['openLoginModal']
  ssoEnabled: boolean
}

const UserSwitcherInner: React.FC<UserSwitcherInnerProps> = ({
  currentUser,
  updateGuestName,
  logout,
  openLoginModal,
  ssoEnabled,
}) => {
  const [tempName, setTempName] = useState(currentUser.name)
  const [isSaving, setIsSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)

  const isGuest = currentUser.id.startsWith('guest-')

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = tempName.trim()
    if (!clean || clean === currentUser.name || isSaving) return

    setIsSaving(true)
    setSaveSuccess(false)
    try {
      const ok = await updateGuestName(clean)
      if (ok) {
        setSaveSuccess(true)
        setTimeout(() => setSaveSuccess(false), 2000)
      }
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Menu.Root>
      <Menu.Trigger
        title={currentUser.name}
        aria-label={`用户账户: ${currentUser.name}`}
        className="h-8 px-1.5 sm:px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer text-slate-700 text-xs font-medium flex items-center gap-1.5 sm:gap-2 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none touch-manipulation"
      >
        <span
          className="hidden sm:inline-block w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: currentUser.color }}
        />
        <UserAvatar user={currentUser} className="w-5 h-5 sm:w-4.5 sm:h-4.5 text-[10px]" />
        <span className="hidden sm:inline truncate max-w-[120px]">{currentUser.name}</span>
        {isGuest && (
          <span className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
            访客
          </span>
        )}
      </Menu.Trigger>

      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="end" className="z-50">
          <Menu.Popup className="w-72 max-w-[calc(100vw-2rem)] rounded-xl bg-white p-2 shadow-xl border border-slate-200 text-slate-700 text-xs focus:outline-none space-y-2">
            {/* 身份基本信息 */}
            <div className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-100">
              <div className="flex items-center justify-between font-medium text-slate-900 text-xs">
                <div className="flex items-center gap-1.5 truncate">
                  {isGuest ? (
                    <Users className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  ) : (
                    <UserIcon className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  )}
                  <span className="truncate font-semibold">{currentUser.name}</span>
                </div>
                {isGuest ? (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100/80 text-amber-800 shrink-0">
                    临时访客
                  </span>
                ) : (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100/80 text-emerald-800 shrink-0">
                    已登录
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mt-1 leading-normal truncate">
                {isGuest
                  ? '当前为匿名会话，支持协同编辑'
                  : currentUser.id}
              </p>
            </div>

            {/* 仅匿名访客支持临时修改名字 */}
            {isGuest && (
              <div className="px-1 pt-1">
                <div className="flex items-center justify-between mb-1.5 text-slate-600 text-[11px] font-medium">
                  <span className="flex items-center gap-1">
                    <Edit3 className="w-3 h-3 text-slate-400" />
                    临时名字
                  </span>
                  {saveSuccess && (
                    <span className="flex items-center gap-0.5 text-emerald-600 text-[10px]">
                      <Check className="w-3 h-3" />
                      已修改
                    </span>
                  )}
                </div>
                <form onSubmit={handleSaveName} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={tempName}
                    onChange={(e) => setTempName(e.target.value)}
                    placeholder="输入临时名字..."
                    maxLength={30}
                    className="flex-1 h-8 text-xs px-2.5 rounded-lg border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                  />
                  <button
                    type="submit"
                    disabled={!tempName.trim() || tempName.trim() === currentUser.name || isSaving}
                    className="h-8 px-3 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 active:bg-slate-950 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shrink-0"
                  >
                    {isSaving ? '保存中' : '保存'}
                  </button>
                </form>
              </div>
            )}

            {/* 登录 / 退出 按钮 */}
            <div className="pt-1 border-t border-slate-100">
              {isGuest ? (
                <button
                  type="button"
                  onClick={openLoginModal}
                  className="w-full h-8 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs hover:shadow-indigo-500/20"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{ssoEnabled ? '使用 Timeway 账号登录' : '登录正式账号'}</span>
                </button>
              ) : (
                <Menu.Item
                  onClick={logout}
                  className="flex items-center gap-1.5 w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer select-none"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>退出当前登录（切回访客）</span>
                </Menu.Item>
              )}
            </div>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
