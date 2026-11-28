# @vebk/charts

Optional KPI & ECharts visualization package for `@vebk/ui`, isolating `echarts` as an optional peer dependency so core `@vebk/ui` stays lightweight.

## Components

- `ProStatCard`: KPI stat card with formatted currency/percent metrics, semantic trend indicator, skeleton loading, and zero-dependency SVG sparklines (`line` / `area` / `bar`).
- `ProChart`: Responsive ECharts container with automatic `ResizeObserver`, `html.dark` theme sync, empty state, and PNG image export.
