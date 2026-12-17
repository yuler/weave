import React, { useEffect, useRef, useState } from 'react'
import { Dialog } from '@base-ui/react'
import { AlertCircle, ArrowLeft, Loader2, LogIn, Mail, RefreshCw, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { api, getTimewaySSOUrl } from '../api'

export const UserPickerDialog: React.FC = () => {
  const {
    isLoginModalOpen,
    closeLoginModal,
    ssoError,
    setSsoError,
    authConfig,
    emailCodeLogin,
  } = useAuth()

  const [isRedirecting, setIsRedirecting] = useState(false)
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [devCode, setDevCode] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isRequesting, setIsRequesting] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const [countdown, setCountdown] = useState(0)

  const codeInputRef = useRef<HTMLInputElement>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const ssoEnabled = !!authConfig?.ssoEnabled

  // 倒计时逻辑
  useEffect(() => {
    if (countdown > 0) {
      timerRef.current = setTimeout(() => {
        setCountdown((c) => c - 1)
      }, 1000)
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [countdown])

  // 弹窗关闭时重置表单状态
  const handleClose = () => {
    closeLoginModal()
    setSsoError(null)
    setErrorMsg(null)
    setStep('email')
    setCode('')
    setDevCode(null)
  }

  // 点击 Timeway SSO
  const handleTimewaySSO = () => {
    setIsRedirecting(true)
    setSsoError(null)
    const targetUrl = getTimewaySSOUrl()
    window.location.href = targetUrl
  }

  // 发送邮箱验证码
  const handleRequestCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('请输入有效的邮箱地址')
      return
    }

    setIsRequesting(true)
    setErrorMsg(null)
    try {
      const res = await api.requestCode(cleanEmail)
      setStep('code')
      setCountdown(60)
      if (res.devCode) {
        setDevCode(res.devCode)
        setCode(res.devCode)
      } else {
        setDevCode(null)
        setCode('')
      }
      setTimeout(() => {
        codeInputRef.current?.focus()
      }, 100)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '发送验证码失败')
    } finally {
      setIsRequesting(false)
    }
  }

  // 校验验证码并登录
  const handleVerifyCode = async (codeToVerify?: string) => {
    const targetCode = (codeToVerify ?? code).trim()
    const cleanEmail = email.trim().toLowerCase()
    if (!targetCode || targetCode.length !== 6) {
      setErrorMsg('请输入 6 位数字验证码')
      return
    }

    setIsVerifying(true)
    setErrorMsg(null)
    try {
      await emailCodeLogin(cleanEmail, targetCode)
      handleClose()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '验证码校验失败')
    } finally {
      setIsVerifying(false)
    }
  }

  // 输入 6 位验证码后自动提交
  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 6)
    setCode(val)
    setErrorMsg(null)
    if (val.length === 6 && !isVerifying) {
      void handleVerifyCode(val)
    }
  }

  const allowedDomainsHint =
    authConfig?.allowedEmailDomains && authConfig.allowedEmailDomains.length > 0
      ? `支持后缀: @${authConfig.allowedEmailDomains.join(', @')}`
      : null

  return (
    <Dialog.Root
      open={isLoginModalOpen}
      onOpenChange={(next) => {
        if (!next) handleClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 transition-opacity" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-md bg-white rounded-2xl p-6 shadow-2xl border border-slate-200 z-50 outline-none max-h-[90vh] overflow-y-auto">
          {/* 关闭按钮 */}
          <button
            type="button"
            onClick={handleClose}
            className="absolute top-4 right-4 w-7 h-7 flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            aria-label="关闭"
          >
            <X className="w-4 h-4" />
          </button>

          {/* 头部标题与描述 */}
          <div className="text-center mb-6">
            <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center mx-auto mb-3 shadow-xs">
              <LogIn className="w-6 h-6" />
            </div>
            <Dialog.Title className="text-xl font-bold text-slate-900">登录 Weave</Dialog.Title>
            <Dialog.Description className="text-sm text-slate-500 mt-1">
              {ssoEnabled
                ? '企业实时协同工作空间，支持单点登录与邮箱免密'
                : '实时协作工作空间，输入邮箱即可免密快速登录'}
            </Dialog.Description>
          </div>

          {/* 错误提示条 */}
          {(ssoError || errorMsg) && (
            <div className="mb-4 rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
              <div className="flex-1 leading-relaxed">{ssoError || errorMsg}</div>
            </div>
          )}

          {/* 内网 SSO 模式入口 (仅在配置了 SSO 时显示) */}
          {ssoEnabled && (
            <div className="space-y-3 mb-5">
              <button
                type="button"
                disabled={isRedirecting}
                onClick={handleTimewaySSO}
                className="w-full h-11 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-medium text-sm transition-all shadow-md hover:shadow-indigo-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
              >
                <LogIn className="w-4 h-4" />
                <span>{isRedirecting ? '正在跳转至 Timeway...' : '使用 Timeway 账号登录'}</span>
              </button>
              <p className="text-[11px] text-center text-slate-400">已登录 Timeway 可直接一键授权进入</p>

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-white px-2 text-slate-400">或使用邮箱免密登录</span>
                </div>
              </div>
            </div>
          )}

          {/* 邮箱验证码登录表单 */}
          <div className="space-y-4">
            {step === 'email' ? (
              <form onSubmit={handleRequestCode} className="space-y-3">
                <div>
                  <label htmlFor="auth-email-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                    工作或个人邮箱
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      id="auth-email-input"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      autoFocus
                      required
                      className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 text-base sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-colors"
                    />
                  </div>
                  {allowedDomainsHint && (
                    <p className="text-[11px] text-slate-400 mt-1">{allowedDomainsHint}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isRequesting || !email.trim()}
                  className="w-full h-10 rounded-lg bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white font-medium text-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
                >
                  {isRequesting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>正在发送验证码...</span>
                    </>
                  ) : (
                    <span>获取验证码</span>
                  )}
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  <span className="truncate mr-2">验证码已发送至 <strong className="text-slate-800">{email}</strong></span>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('email')
                      setCode('')
                      setErrorMsg(null)
                    }}
                    className="text-indigo-600 hover:text-indigo-700 font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-3 h-3" /> 修改邮箱
                  </button>
                </div>

                {devCode && (
                  <div className="bg-amber-50 text-amber-800 border border-amber-200/80 rounded-lg p-2.5 text-xs flex items-center justify-between">
                    <span>💡 开发环境验证码: <code className="font-mono font-bold text-amber-900 bg-amber-100 px-1 py-0.5 rounded">{devCode}</code> (已自动填入)</span>
                  </div>
                )}

                <div>
                  <label htmlFor="auth-code-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                    6 位数字验证码
                  </label>
                  <input
                    ref={codeInputRef}
                    id="auth-code-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={code}
                    onChange={handleCodeChange}
                    placeholder="000000"
                    className="w-full h-11 text-center font-mono text-xl tracking-[0.4em] rounded-lg border border-slate-200 text-slate-900 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-colors"
                  />
                </div>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    disabled={countdown > 0 || isRequesting}
                    onClick={() => handleRequestCode()}
                    className="text-slate-500 hover:text-slate-800 disabled:text-slate-400 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${isRequesting ? 'animate-spin' : ''}`} />
                    <span>{countdown > 0 ? `${countdown}s 后可重新获取` : '重新获取验证码'}</span>
                  </button>

                  <span className="text-slate-400">10分钟内有效</span>
                </div>

                <button
                  type="button"
                  disabled={isVerifying || code.length !== 6}
                  onClick={() => handleVerifyCode()}
                  className="w-full h-10 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-medium text-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
                >
                  {isVerifying ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>正在验证并登录...</span>
                    </>
                  ) : (
                    <span>验证并登录</span>
                  )}
                </button>
              </div>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export const LoginDialog = UserPickerDialog
