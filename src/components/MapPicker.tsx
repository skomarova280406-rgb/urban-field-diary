import { useEffect } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import type { LatLng } from '../types'
import { DEFAULT_CENTER, DEFAULT_ZOOM, MAP_HEIGHT } from '../constants'
import { PRIMARY, SURFACE } from '../theme/theme'

const pinIcon = L.divIcon({
  className: '',
  html: `<div style="width:22px;height:22px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${PRIMARY};border:4px solid ${SURFACE};box-shadow:0 2px 8px rgba(0,0,0,.35),0 0 0 1px rgba(0,0,0,.12)"></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 22],
})

function ClickToPlace({ onPick }: { onPick: (value: LatLng) => void }) {
  useMapEvents({
    click: (event) => onPick({ lat: event.latlng.lat, lng: event.latlng.lng }),
  })
  return null
}

function Recenter({ value }: { value: LatLng }) {
  const map = useMap()
  useEffect(() => {
    map.panTo([value.lat, value.lng])
  }, [map, value.lat, value.lng])
  return null
}

function MapControlStyles() {
  const map = useMap()
  useEffect(() => {
    map.attributionControl?.setPrefix(false)
    // Leaflet задаёт кнопкам масштаба отдельный моноширинный шрифт.
    map.zoomControl?.getContainer()?.querySelectorAll('a').forEach((button) => {
      button.style.fontFamily = 'inherit'
    })
  }, [map])
  return null
}

interface MapPickerProps {
  value: LatLng | null
  onChange?: (value: LatLng) => void
  height?: number
}

/** Карта OSM с пином: клик и перетаскивание меняют точку. Без onChange — только просмотр. */
export function MapPicker({ value, onChange, height = MAP_HEIGHT }: MapPickerProps) {
  const center = value ?? DEFAULT_CENTER
  const interactive = typeof onChange === 'function'

  return (
    <div
      style={{
        height,
        borderRadius: 12,
        overflow: 'hidden',
        isolation: 'isolate',
        zIndex: 0,
      }}
    >
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={value ? DEFAULT_ZOOM : 12}
        style={{ height: '100%', width: '100%', fontFamily: 'var(--mantine-font-family)' }}
        scrollWheelZoom={interactive}
        dragging={interactive}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapControlStyles />
        {interactive && onChange ? <ClickToPlace onPick={onChange} /> : null}
        {value ? (
          <Marker
            position={[value.lat, value.lng]}
            icon={pinIcon}
            draggable={interactive}
            eventHandlers={
              interactive && onChange
                ? {
                    dragend: (event) => {
                      const marker = event.target as L.Marker
                      const next = marker.getLatLng()
                      onChange({ lat: next.lat, lng: next.lng })
                    },
                  }
                : undefined
            }
          />
        ) : null}
        {value ? <Recenter value={value} /> : null}
      </MapContainer>
    </div>
  )
}
