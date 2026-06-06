import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'

const TOKEN_KEY = 'vb_token'
const USER_KEY  = 'vb_user'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user,  setUser]  = useState(() => {
    try { return JSON.parse(localStorage.getItem(USER_KEY)) } catch { return null }
  })
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))
  const [loading, setLoading] = useState(false)

  const login = useCallback((tokenVal, userVal) => {
    localStorage.setItem(TOKEN_KEY, tokenVal)
    localStorage.setItem(USER_KEY, JSON.stringify(userVal))
    setToken(tokenVal)
    setUser(userVal)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setToken(null)
    setUser(null)
  }, [])

  const isAuthenticated = !!token && !!user

  // Role helpers
  const isAdmin           = user?.role === 'admin'
  const isManager         = user?.role === 'manager'
  const isProcurement     = user?.role === 'procurement_officer'
  const isVendor          = user?.role === 'vendor'
  const canManageVendors  = isAdmin || isProcurement
  const canManageRFQs     = isAdmin || isProcurement
  const canApprove        = isAdmin || isManager
  const canViewPO         = !isVendor || true  // all roles can view their POs
  const canCreatePO       = isAdmin || isProcurement

  return (
    <AuthContext.Provider value={{
      user, token, loading, setLoading,
      isAuthenticated,
      isAdmin, isManager, isProcurement, isVendor,
      canManageVendors, canManageRFQs, canApprove, canViewPO, canCreatePO,
      login, logout,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}