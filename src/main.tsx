import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material'
import { ptBR } from '@mui/material/locale'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/inter/wght.css'
import App from './App.tsx'

const theme = createTheme(
  {
    palette: {
      primary: {
        main: '#1f8f66',
        light: '#d6f4e8',
        dark: '#176f4f',
        contrastText: '#ffffff',
      },
      secondary: {
        main: '#12523b',
      },
      background: {
        default: '#eef7f3',
        paper: '#ffffff',
      },
      text: {
        primary: '#17342a',
        secondary: '#4f6b60',
      },
      divider: '#d7e7e0',
    },
    shape: { borderRadius: 8 },
    typography: {
      fontFamily: '"Inter Variable", Inter, system-ui, sans-serif',
      fontWeightMedium: 600,
      h5: {
        fontSize: 'clamp(1.375rem, 1.125rem + 0.65vw, 1.75rem)',
        fontWeight: 700,
        lineHeight: 1.25,
      },
      h6: { fontSize: '1.0625rem', fontWeight: 600, lineHeight: 1.4 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiTypography: {
        defaultProps: { variantMapping: { h5: 'h1', h6: 'h2' } },
      },
      MuiButtonBase: {
        styleOverrides: {
          root: { '&.Mui-focusVisible': { outline: '2px solid', outlineOffset: 2 } },
        },
      },
      MuiAppBar: {
        styleOverrides: { root: { '& .Mui-focusVisible': { outlineColor: '#ffffff' } } },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: ({ theme }) => ({
            minHeight: 36,
            '&.Mui-focusVisible': { outlineColor: theme.palette.primary.dark },
            '@media (pointer: coarse)': { minHeight: 44 },
          }),
          containedPrimary: ({ theme }) => ({
            backgroundColor: theme.palette.primary.dark,
            '&:hover': { backgroundColor: theme.palette.secondary.main },
          }),
          outlinedPrimary: ({ theme }) => ({
            color: theme.palette.secondary.main,
            borderColor: '#b9d5c8',
          }),
          textPrimary: ({ theme }) => ({ color: theme.palette.primary.dark }),
        },
      },
      MuiIconButton: {
        styleOverrides: { root: { '@media (pointer: coarse)': { minHeight: 44, minWidth: 44 } } },
      },
      MuiPaper: {
        styleOverrides: {
          elevation1: ({ theme }) => ({ boxShadow: 'none', border: `1px solid ${theme.palette.divider}` }),
        },
      },
      MuiTextField: { defaultProps: { size: 'small' } },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            minWidth: 0,
            '@media (pointer: coarse)': { minHeight: 44, fontSize: '1rem' },
          },
        },
      },
      MuiTableContainer: {
        styleOverrides: { root: { minWidth: 0 } },
      },
      MuiTablePagination: {
        styleOverrides: {
          toolbar: {
            '@media (max-width: 599px)': { flexWrap: 'wrap', columnGap: 4, paddingInline: 8 },
          },
          spacer: { '@media (max-width: 599px)': { display: 'none' } },
          selectRoot: { '@media (max-width: 599px)': { marginInline: 4 } },
          actions: { '@media (max-width: 599px)': { marginLeft: 4 } },
        },
      },
      MuiSkeleton: {
        styleOverrides: { root: { '@media (prefers-reduced-motion: reduce)': { animation: 'none' } } },
      },
    },
  },
  ptBR,
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ThemeProvider>
  </StrictMode>,
)
