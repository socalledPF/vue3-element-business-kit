# `@vebk/screen-geo`

Official IOC GIS and map stage adapters for `@vebk/screen`'s `ScreenMapStage` component.

- `createEChartsGeoAdapter` — ECharts Geo / Scatter / Flight-lines adapter with theme palette sync
- `createMapLibreAdapter` — MapLibre GL vector/raster map adapter with marker & GeoJSON updates
- `createAMapAdapter` — AMap (高德地图) JSAPI adapter with auto light/dark style sync
- `createOfflineGeoAdapter` — Zero-dependency offline vector SVG stage with pulsing nodes & arcs
- `createAntiScaleCoordinatePicker` — Anti-scale coordinate normalization for CSS-scaled `ScreenContainer`

All map engines (`echarts`, `maplibre-gl`, `@amap/amap-jsapi-loader`) are strictly optional `peerDependencies`.
