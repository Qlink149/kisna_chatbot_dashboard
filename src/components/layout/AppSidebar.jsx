import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { logout } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from '@/components/ui/sidebar'
import { cn } from '@/lib/utils'
import { ChangePasswordSheet } from '@/components/layout/ChangePasswordSheet'
import {
  LayoutDashboard,
  Users,
  PanelLeftClose,
  PanelLeftOpen,
  Diamond,
  ShieldCheck,
  LogOut,
  KeyRound,
  AlertTriangle,
  Phone,
  MapPin,
  Store,
  MessageSquareText,
  Clock,
  Megaphone,
  Wallet,
} from 'lucide-react'

const navGroups = [
  {
    label: 'Main',
    items: [
      { to: '/', label: 'Overview', icon: LayoutDashboard, exact: true },
      { to: '/users', label: 'Users', icon: Users },
      { to: '/complaints', label: 'Complaints', icon: AlertTriangle },
      { to: '/callbacks', label: 'Callbacks', icon: Phone },
      { to: '/store-visits', label: 'Store Visits', icon: MapPin },
      { to: '/stores', label: 'Stores', icon: Store },
      { to: '/quick-replies', label: 'Quick replies', icon: MessageSquareText },
      { to: '/support-hours', label: 'Support hours', icon: Clock },
      { to: '/dropoff-message', label: 'Drop-off message', icon: Megaphone },
      // Shown only when /system/auth/me has features.wallet === true.
      { to: '/wallet', label: 'Wallet', icon: Wallet, feature: 'wallet' },
    ],
  },
]

function NavItem({ to, label, icon: Icon, exact }) {
  const location = useLocation()
  const { state } = useSidebar()
  const collapsed = state === 'collapsed'

  const isActive = exact
    ? location.pathname === to
    : location.pathname.startsWith(to)

  return (
    <NavLink
      to={to}
      title={collapsed ? label : undefined}
      className={cn(
        'group flex items-center gap-3 rounded-lg text-sm font-medium transition-all duration-150',
        collapsed
          ? 'justify-center px-0 py-1 bg-transparent hover:bg-transparent border-transparent'
          : cn(
              'px-3 py-2.5',
              isActive ? 'nav-link-active' : 'nav-link-idle'
            )
      )}
    >
      {collapsed ? (
        <span className={cn(
          'flex h-10 w-10 items-center justify-center rounded-xl transition-colors',
          isActive
            ? 'nav-link-active'
            : 'nav-link-idle hover:bg-[rgba(12,8,40,0.055)]'
        )}>
          <Icon className={cn('nav-icon h-5 w-5 shrink-0', isActive ? '' : '')} />
        </span>
      ) : (
        <>
          <Icon className="nav-icon h-4 w-4 shrink-0" />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  )
}

export function AppSidebar() {
  const { toggleSidebar, state } = useSidebar()
  const { user } = useAuth()
  const collapsed = state === 'collapsed'
  const [passwordOpen, setPasswordOpen] = useState(false)
  const walletOnly = user?.features?.wallet_only === true
  const visible = item =>
    walletOnly ? item.to === '/wallet' : !item.feature || user?.features?.[item.feature] === true

  async function handleLogout() {
    try { await logout() } catch {}
    window.location.href = '/login'
  }

  return (
    <Sidebar collapsible="icon" className="border-r-0 relative">
      <div
        className="absolute left-0 right-0 top-0 h-[2px] z-10"
        style={{
          background:
            'linear-gradient(90deg, rgba(31,7,152,0.88) 0%, rgba(141,87,222,0.42) 52%, transparent 100%)',
        }}
      />

      {/* Brand */}
      <SidebarHeader className={cn('pt-5 pb-5 relative', collapsed ? 'px-0 flex items-center justify-center' : 'px-4')}>
        <div className={cn('flex items-center gap-3', collapsed && 'justify-center')}>
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-lg"
            style={{
              background: 'linear-gradient(135deg, #8d57de 0%, #5d27ca 50%, #1f0798 100%)',
              boxShadow: '0 8px 24px rgba(93,39,202,0.28)',
            }}
          >
            <Diamond className="h-4 w-4 text-white" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-sm font-bold leading-none" style={{ color: 'var(--text)' }}>KISNA</p>
              <p className="text-[11px] mt-1 leading-none text-muted-foreground">Diamond & Gold</p>
            </div>
          )}
        </div>
      </SidebarHeader>

      {/* Nav */}
      <SidebarContent className={cn('', collapsed ? 'px-2' : 'px-3')}>
        <div className="space-y-6">
          {navGroups.filter(({ items }) => items.some(visible)).map(({ label, items }) => (
            <div key={label}>
              {!collapsed && (
                <p
                  className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground"
                >
                  {label}
                </p>
              )}
              {collapsed && <div className="mb-2 h-px mx-1" style={{ background: 'rgba(12,8,40,0.08)' }} />}
              <div className="space-y-0.5">
                {items.filter(visible).map((item) => (
                  <NavItem key={item.to} {...item} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </SidebarContent>

      {/* Footer */}
      <SidebarFooter className={cn('py-4 space-y-3', collapsed ? 'px-2' : 'px-4')}>
        {/* Admin badge */}
        {!collapsed ? (
          <div
            className="flex items-center gap-3 rounded-lg px-3 py-2.5"
            style={{
              background: 'rgb(var(--royal-rgb) / 0.06)',
              border: '1px solid rgb(var(--royal-rgb) / 0.12)',
            }}
          >
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
              style={{ background: 'rgb(var(--violet-rgb) / 0.12)' }}
            >
              <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--violet)' }} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium leading-none" style={{ color: 'var(--text)' }}>{walletOnly ? 'Accounts' : 'Admin'}</p>
              <p className="text-[11px] mt-1 leading-none text-muted-foreground">{walletOnly ? 'Wallet access' : 'Internal access'}</p>
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full"
              style={{ background: 'rgb(var(--violet-rgb) / 0.12)' }}
              title={walletOnly ? 'Accounts' : 'Admin'}
            >
              <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--violet)' }} />
            </div>
          </div>
        )}

        <div className="space-y-1">
          <button
            onClick={() => setPasswordOpen(true)}
            title={collapsed ? 'Change password' : undefined}
            className={cn(
              'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors nav-link-idle',
              collapsed && 'justify-center px-2'
            )}
          >
            <KeyRound className="nav-icon h-4 w-4" />
            {!collapsed && <span>Change password</span>}
          </button>

          {/* Logout button */}
          <button
            onClick={handleLogout}
            title={collapsed ? 'Log out' : undefined}
            className={cn(
              'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
              'text-[#d25f86] hover:bg-[rgba(210,95,134,0.08)] hover:text-[#d25f86]',
              collapsed && 'justify-center px-2'
            )}
          >
            <LogOut className="h-4 w-4" />
            {!collapsed && <span>Log out</span>}
          </button>

          {/* Collapse toggle */}
          <button
            onClick={toggleSidebar}
            title={collapsed ? 'Expand' : 'Collapse'}
            className={cn(
              'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors nav-link-idle',
              collapsed && 'justify-center px-2'
            )}
          >
            {collapsed
              ? <PanelLeftOpen className="nav-icon h-4 w-4" />
              : <><PanelLeftClose className="nav-icon h-4 w-4" /><span>Collapse</span></>
            }
          </button>
        </div>
      </SidebarFooter>
      <ChangePasswordSheet open={passwordOpen} onOpenChange={setPasswordOpen} />
    </Sidebar>
  )
}
