import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from '@/components/ui/sidebar'
import { SidebarInsetTopbar } from '@/components/sidebar-app/inset-topbar'
import {
  SidebarWorkspaceHeader,
  WorkspaceTile,
} from '@/components/sidebar-app/workspace-header'
import { SidebarUserFooter } from '@/components/sidebar-app/user-footer'
import { MenuItem } from '@/components/ui/menu-item'
import { useIcon, useIcons, type IconName } from '@/lib/icon-context'
import { clearToken } from '@/lib/api'
import type { ReactNode } from 'react'

const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/smtp', label: '发件通道', icon: 'mail' },
  { to: '/send', label: '发信', icon: 'rocket' },
  { to: '/apikeys', label: 'API Keys', icon: 'lock' },
  { to: '/logs', label: '邮件日志', icon: 'inbox' },
  { to: '/analytics', label: '数据统计', icon: 'star' },
  { to: '/about', label: '关于', icon: 'globe' },
]

export function AppShell({ title, children }: { title: string; children: ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const icons = useIcons()
  const ArrowLeft = useIcon('arrow-left')

  function logout() {
    clearToken()
    navigate('/', { replace: true })
  }

  return (
    <SidebarProvider defaultOpen>
      <Sidebar variant="inset">
        <SidebarHeader>
          <SidebarWorkspaceHeader
            name="Amail"
            tile={<WorkspaceTile>A</WorkspaceTile>}
          />
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>后台</SidebarGroupLabel>
            <SidebarMenu>
              {NAV.map((item) => {
                const active =
                  location.pathname === item.to ||
                  location.pathname.startsWith(item.to + '/')
                return (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      icon={icons[item.icon]}
                      isActive={active}
                      render={<NavLink to={item.to} />}
                    >
                      {item.label}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarUserFooter
            name="管理员"
            avatar={
              <span className="flex size-5 items-center justify-center rounded-full bg-muted-foreground text-[10px] text-background">
                A
              </span>
            }
            menu={
              <MenuItem index={0} icon={ArrowLeft} label="退出" onSelect={logout} />
            }
          />
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <SidebarInsetTopbar>
          <h1 className="text-[15px] font-medium">{title}</h1>
        </SidebarInsetTopbar>
        <div className="flex-1 overflow-auto px-4 pb-8 pt-2">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
