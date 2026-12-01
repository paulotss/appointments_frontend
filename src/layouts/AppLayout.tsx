import ExitToAppIcon from '@mui/icons-material/ExitToApp'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import MenuIcon from '@mui/icons-material/Menu'
import {
  AppBar,
  Avatar,
  Box,
  Collapse,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Toolbar,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { useMemo, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import logoSeraphisBranca from '../assets/logo-seraphis-branca.png'
import { clearToken, getLoggedUser, getUserRole } from '../services/authStorage'
import { TOP_BAR_HEIGHT } from './layoutMetrics'
import { getMenuItems, getSubmenuIdForPath, isLinkActive } from './menuConfig'

const menuItemSx = {
  minHeight: 36,
  px: 1.25,
  py: 0.5,
  borderRadius: 1,
  '& .MuiListItemIcon-root': { minWidth: 30, color: 'inherit' },
  '& .MuiListItemIcon-root svg': { fontSize: 19 },
  '& .MuiListItemText-primary': { fontSize: '0.875rem', lineHeight: 1.35 },
  '&.Mui-selected, &.Mui-selected:hover': {
    bgcolor: 'primary.light',
    color: 'secondary.main',
    '& .MuiListItemText-primary': { fontWeight: 700 },
  },
  '@media (pointer: coarse)': { minHeight: 44 },
} as const

function getUserInitials(name: string) {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function AppLayout() {
  const theme = useTheme()
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'))
  const location = useLocation()
  const navigate = useNavigate()
  const role = getUserRole()
  const loggedUser = getLoggedUser()
  const displayName = loggedUser?.name?.trim() || loggedUser?.usernameLogin?.trim() || 'Usuário'
  const menuItems = useMemo(() => getMenuItems(role), [role])
  const activeGroup = getSubmenuIdForPath(location.pathname, menuItems)
  const [mobileMenuLocation, setMobileMenuLocation] = useState<string | null>(null)
  const [groupOverrides, setGroupOverrides] = useState({ path: '', open: {} as Record<string, boolean> })
  const [userMenuAnchor, setUserMenuAnchor] = useState<HTMLElement | null>(null)
  const mainRef = useRef<HTMLElement>(null)
  const mobileMenuOpen = !isDesktop && mobileMenuLocation === location.key
  const groupOpen = groupOverrides.path === location.pathname ? groupOverrides.open : {}

  function handleNavigation() {
    if (mobileMenuOpen) {
      setMobileMenuLocation(null)
      mainRef.current?.focus({ preventScroll: true })
    }
  }

  function handleLogout() {
    setUserMenuAnchor(null)
    clearToken()
    navigate('/login', { replace: true })
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh', bgcolor: 'grey.100' }}>
      <AppBar position="sticky" elevation={0} sx={{ bgcolor: 'primary.dark', color: 'primary.contrastText' }}>
        <Toolbar
          disableGutters
          variant="dense"
          sx={{ minHeight: TOP_BAR_HEIGHT, px: { xs: 1.5, sm: 2, lg: 3 }, gap: { xs: 0.75, sm: 1.25 } }}
        >
          <IconButton
            color="inherit"
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls={mobileMenuOpen ? 'navigation-menu' : undefined}
            onClick={() => setMobileMenuLocation(mobileMenuOpen ? null : location.key)}
            sx={{ display: { md: 'none' }, bgcolor: 'secondary.main' }}
          >
            <MenuIcon />
          </IconButton>
          <Box component="img" src={logoSeraphisBranca} alt="" width={38} height={38} sx={{ flexShrink: 0 }} />
          <Typography fontSize={{ xs: '0.9375rem', sm: '1rem' }} fontWeight={700} lineHeight={1.2}>
            Clínica Seraphis
          </Typography>
          <IconButton
            color="inherit"
            aria-label="Menu do usuário"
            aria-controls={userMenuAnchor ? 'user-menu' : undefined}
            aria-haspopup="menu"
            aria-expanded={Boolean(userMenuAnchor)}
            onClick={(event) => setUserMenuAnchor(event.currentTarget)}
            sx={{ ml: 'auto', p: 0.5 }}
          >
            <Avatar sx={{ bgcolor: 'secondary.main', color: 'inherit', width: 36, height: 36, fontSize: 14, fontWeight: 700 }}>
              {getUserInitials(displayName)}
            </Avatar>
          </IconButton>
          <Menu
            id="user-menu"
            anchorEl={userMenuAnchor}
            open={Boolean(userMenuAnchor)}
            onClose={() => setUserMenuAnchor(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            <MenuItem onClick={handleLogout}>
              <ListItemIcon><ExitToAppIcon fontSize="small" /></ListItemIcon>
              Sair
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      <Box sx={{ flex: 1, display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '216px minmax(0, 1fr)', lg: '232px minmax(0, 1fr)' }, gridTemplateRows: { xs: 'auto 1fr', md: '1fr' } }}>
        <Collapse
          in={isDesktop || mobileMenuOpen}
          timeout={isDesktop ? 0 : 'auto'}
          unmountOnExit
          sx={{ position: { md: 'sticky' }, top: TOP_BAR_HEIGHT, alignSelf: 'start', minWidth: 0 }}
        >
          <Box
            component="nav"
            id="navigation-menu"
            aria-label="Menu principal"
            sx={{
              px: 1.25,
              py: 1.5,
              bgcolor: 'background.paper',
              borderRight: { md: '1px solid' },
              borderRightColor: { md: 'divider' },
              borderBottom: { xs: '1px solid', md: 0 },
              borderBottomColor: 'divider',
              height: { md: `calc(100dvh - ${TOP_BAR_HEIGHT}px)` },
              maxHeight: { xs: '65dvh', md: 'none' },
              overflowY: 'auto',
            }}
          >
            <List component="div" disablePadding>
              {menuItems.map((item) => {
                if (item.kind === 'link') {
                  const selected = isLinkActive(location.pathname, item)
                  return (
                    <ListItemButton key={item.id} component={Link} to={item.to} selected={selected} aria-current={selected ? 'page' : undefined} onClick={handleNavigation} sx={menuItemSx}>
                      <ListItemIcon>{item.icon}</ListItemIcon>
                      <ListItemText primary={item.label} />
                    </ListItemButton>
                  )
                }

                const open = groupOpen[item.id] ?? activeGroup === item.id
                const groupId = `menu-group-${item.id}`
                return (
                  <Box key={item.id}>
                    <ListItemButton
                      component="button"
                      type="button"
                      aria-expanded={open}
                      aria-controls={open ? groupId : undefined}
                      onClick={() => setGroupOverrides({ path: location.pathname, open: { ...groupOpen, [item.id]: !open } })}
                      sx={{ ...menuItemSx, width: '100%', textAlign: 'left', ...(activeGroup === item.id && { color: 'secondary.main' }) }}
                    >
                      <ListItemIcon>{item.icon}</ListItemIcon>
                      <ListItemText primary={item.label} slotProps={{ primary: { fontWeight: 600 } }} />
                      <ExpandMoreIcon sx={{ fontSize: 18, transform: open ? 'rotate(180deg)' : undefined }} />
                    </ListItemButton>
                    <Collapse in={open} timeout="auto" unmountOnExit>
                      <List id={groupId} component="div" disablePadding>
                        {item.items.map((child) => {
                          if (child.kind === 'divider') {
                            return (
                              <ListSubheader key={child.label} component="div" disableSticky sx={{ pl: 5, py: 0.75, lineHeight: 1.35, fontSize: '0.75rem' }}>
                                {child.label}
                              </ListSubheader>
                            )
                          }

                          const selected = isLinkActive(location.pathname, child)
                          return (
                            <ListItemButton key={child.to} component={Link} to={child.to} selected={selected} aria-current={selected ? 'page' : undefined} onClick={handleNavigation} sx={{ ...menuItemSx, pl: 5 }}>
                              <ListItemText primary={child.label} />
                            </ListItemButton>
                          )
                        })}
                      </List>
                    </Collapse>
                  </Box>
                )
              })}
            </List>
          </Box>
        </Collapse>

        <Box
          ref={mainRef}
          component="main"
          tabIndex={-1}
          sx={{
            gridRow: { xs: 2, md: 1 },
            gridColumn: { xs: 1, md: 2 },
            minWidth: 0,
            containerType: 'inline-size',
            containerName: 'app-page',
            '--page-padding-x': { xs: '12px', sm: '16px', lg: '24px' },
            '--page-padding-y': { xs: '16px', lg: '24px' },
            px: 'var(--page-padding-x)',
            py: 'var(--page-padding-y)',
            '&:focus': { outline: 'none' },
          }}
        >
          <Outlet />
        </Box>
      </Box>
    </Box>
  )
}
