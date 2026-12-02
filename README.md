# ViajaFácil

App Android para organizar viajes: crear viajes, descubrir lugares, ver el mapa, hacer itinerarios por días, guardar favoritos y llevar un diario con fotos.

Hecha con Expo, React Native, TypeScript, Expo Router y SQLite. Se compila en la nube con GitHub Actions (archivo `.github/workflows/build.yml`) y cada compilación publica la APK en la sección *Releases*.

## Servicios externos (todos gratuitos, sin clave)
- **Nominatim (OpenStreetMap)**: búsqueda de lugares por nombre y de ciudades. Máx. 1 petición por segundo.
- **Overpass API (OpenStreetMap)**: lugares de interés, hoteles y restaurantes cercanos. Se usa la instancia de Private.coffee y, si falla, la principal.
- **Mosaicos de mapa de OpenStreetMap** + **Leaflet** (incluido en la app): visualización del mapa.
Datos © OpenStreetMap contributors.
