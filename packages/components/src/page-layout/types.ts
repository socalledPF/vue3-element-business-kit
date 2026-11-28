export interface ProBreadcrumbItem {
  label: string
  to?: string
  onClick?: () => void
}

export interface ProPageTabItem {
  name: string
  label: string
  badge?: number | string
  disabled?: boolean
}

export interface ProPageLayoutProps {
  title?: string
  subtitle?: string
  breadcrumbs?: ProBreadcrumbItem[]
  showBack?: boolean
  tabs?: ProPageTabItem[]
  activeTab?: string
  cardHeader?: boolean
  stickyFooter?: boolean
  maxWidth?: string | number
}

export interface ProSplitLayoutProps {
  leftTitle?: string
  leftWidth?: number
  minLeftWidth?: number
  maxLeftWidth?: number
  collapsible?: boolean
  defaultCollapsed?: boolean
  resizable?: boolean
  card?: boolean
}
