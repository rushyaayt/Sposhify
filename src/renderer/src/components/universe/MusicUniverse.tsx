import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Play, Sparkles, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react'
import type { Track } from '@shared/types/track'
import { usePlayerStore } from '../../store/playerStore'

interface MusicUniverseProps {
  tracks: Track[]
  onOpenArtist: (artistName: string) => void
}

interface GalaxyNode {
  genre: string
  x: number
  y: number
  color: string
}

interface PlanetNode {
  artistName: string
  genre: string
  x: number
  y: number
  radius: number
  color: string
  tracks: Track[]
}

const GALAXY_COLORS = [
  '#1db954',
  '#6366f1',
  '#ec4899',
  '#f59e0b',
  '#06b6d4',
  '#a855f7',
  '#10b981',
  '#f43f5e'
]

export const MusicUniverse: React.FC<MusicUniverseProps> = ({ tracks, onOpenArtist }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { playTrack } = usePlayerStore()

  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState<{ x: number; y: number } | null>(null)
  const [selectedPlanet, setSelectedPlanet] = useState<PlanetNode | null>(null)
  const [hoveredName, setHoveredName] = useState<string | null>(null)

  const { galaxies, planets, edges } = useMemo(() => {
    const byGenre = new Map<string, Map<string, Track[]>>()
    for (const t of tracks) {
      const g = t.genre || 'Unknown'
      if (!byGenre.has(g)) byGenre.set(g, new Map())
      const artistMap = byGenre.get(g)!
      const list = artistMap.get(t.artistName) ?? []
      list.push(t)
      artistMap.set(t.artistName, list)
    }

    const genreList = Array.from(byGenre.keys()).slice(0, 10)
    const galaxyNodes: GalaxyNode[] = []
    const planetNodes: PlanetNode[] = []
    const edgeList: Array<[PlanetNode, PlanetNode]> = []

    const centerX = 500
    const centerY = 340
    const galaxyOrbit = 230

    genreList.forEach((genre, gIdx) => {
      const angle = (gIdx / Math.max(1, genreList.length)) * Math.PI * 2
      const gx = centerX + Math.cos(angle) * (genreList.length === 1 ? 0 : galaxyOrbit)
      const gy = centerY + Math.sin(angle) * (genreList.length === 1 ? 0 : galaxyOrbit * 0.78)
      const color = GALAXY_COLORS[gIdx % GALAXY_COLORS.length]!
      galaxyNodes.push({ genre, x: gx, y: gy, color })

      const artistEntries = Array.from(byGenre.get(genre)!.entries())
      const clusterPlanets: PlanetNode[] = []
      artistEntries.forEach(([artistName, artistTracks], aIdx) => {
        const aAngle = (aIdx / Math.max(1, artistEntries.length)) * Math.PI * 2 + gIdx * 0.5
        const dist = 48 + (aIdx % 3) * 34
        const px = gx + Math.cos(aAngle) * dist
        const py = gy + Math.sin(aAngle) * dist
        const radius = Math.min(20, 7 + artistTracks.length * 1.6)
        const p: PlanetNode = {
          artistName,
          genre,
          x: px,
          y: py,
          radius,
          color,
          tracks: artistTracks
        }
        planetNodes.push(p)
        clusterPlanets.push(p)
      })

      for (let i = 0; i < clusterPlanets.length - 1; i++) {
        edgeList.push([clusterPlanets[i]!, clusterPlanets[i + 1]!])
      }
    })

    return { galaxies: galaxyNodes, planets: planetNodes, edges: edgeList }
  }, [tracks])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf: number | null = null
    let t = 0

    const render = (): void => {
      t += 0.015
      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)

      // Deep space background
      const bg = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.7)
      bg.addColorStop(0, '#11162b')
      bg.addColorStop(1, '#06070c')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)

      ctx.save()
      ctx.translate(w / 2 + pan.x, h / 2 + pan.y)
      ctx.scale(zoom, zoom)
      ctx.translate(-500, -340)

      // Galaxy nebulae
      for (const g of galaxies) {
        const grad = ctx.createRadialGradient(g.x, g.y, 10, g.x, g.y, 145)
        grad.addColorStop(0, `${g.color}33`)
        grad.addColorStop(1, 'transparent')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(g.x, g.y, 145, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = 'rgba(255,255,255,0.65)'
        ctx.font = '600 12px Inter, Segoe UI, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(g.genre.toUpperCase(), g.x, g.y - 115)
      }

      // Glowing similarity paths
      for (const [a, b] of edges) {
        ctx.strokeStyle = `${a.color}55`
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
      }

      // Artist planets
      for (const p of planets) {
        const isSelected = selectedPlanet?.artistName === p.artistName
        const isHovered = hoveredName === p.artistName
        const pulse = isSelected || isHovered ? 1 + Math.sin(t * 3) * 0.12 : 1
        const r = p.radius * pulse

        ctx.shadowColor = p.color
        ctx.shadowBlur = isSelected || isHovered ? 22 : 10
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0

        if (isSelected || isHovered || zoom > 1.1 || p.radius > 10) {
          ctx.fillStyle = '#f8fafc'
          ctx.font = '500 11px Inter, Segoe UI, sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText(p.artistName, p.x, p.y + r + 14)
        }
      }

      ctx.restore()
      raf = requestAnimationFrame(render)
    }

    raf = requestAnimationFrame(render)
    return () => {
      if (raf !== null) cancelAnimationFrame(raf)
    }
  }, [galaxies, planets, edges, zoom, pan, selectedPlanet, hoveredName])

  const screenToWorld = (clientX: number, clientY: number): { x: number; y: number } => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    const sx = ((clientX - rect.left) / rect.width) * canvas.width
    const sy = ((clientY - rect.top) / rect.height) * canvas.height
    const wx = (sx - canvas.width / 2 - pan.x) / zoom + 500
    const wy = (sy - canvas.height / 2 - pan.y) / zoom + 340
    return { x: wx, y: wy }
  }

  const findPlanetAt = (wx: number, wy: number): PlanetNode | null => {
    for (const p of planets) {
      const dx = p.x - wx
      const dy = p.y - wy
      if (Math.hypot(dx, dy) <= p.radius + 6) return p
    }
    return null
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/10">
      <div className="glass-panel z-10 flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-emerald-400" />
          <div>
            <h2 className="text-base font-bold">Music Universe</h2>
            <p className="text-xs text-slate-400">
              Genres are galaxies, artists are planets, and glowing paths connect similar artists.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setZoom((z) => Math.min(2.8, z + 0.25))}
            className="rounded-lg bg-white/10 p-2 hover:bg-white/20"
            title="Zoom In"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(0.45, z - 0.25))}
            className="rounded-lg bg-white/10 p-2 hover:bg-white/20"
            title="Zoom Out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            onClick={() => {
              setZoom(1)
              setPan({ x: 0, y: 0 })
            }}
            className="rounded-lg bg-white/10 p-2 hover:bg-white/20"
            title="Reset View"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="relative flex-1">
        <canvas
          ref={canvasRef}
          width={1000}
          height={680}
          className="h-full w-full cursor-grab active:cursor-grabbing"
          onWheel={(e) => {
            e.preventDefault()
            setZoom((z) => Math.min(2.8, Math.max(0.45, z - e.deltaY * 0.001)))
          }}
          onMouseDown={(e) => {
            setDragging({ x: e.clientX - pan.x, y: e.clientY - pan.y })
          }}
          onMouseMove={(e) => {
            if (dragging) {
              setPan({ x: e.clientX - dragging.x, y: e.clientY - dragging.y })
              return
            }
            const { x, y } = screenToWorld(e.clientX, e.clientY)
            const hit = findPlanetAt(x, y)
            setHoveredName(hit?.artistName ?? null)
          }}
          onMouseUp={(e) => {
            if (dragging) {
              const moved = Math.hypot(e.clientX - pan.x - dragging.x, e.clientY - pan.y - dragging.y)
              setDragging(null)
              if (moved < 5) {
                const { x, y } = screenToWorld(e.clientX, e.clientY)
                setSelectedPlanet(findPlanetAt(x, y))
              }
            }
          }}
        />

        {tracks.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="glass-elevated rounded-2xl p-6 text-center">
              <p className="text-sm font-semibold">Your Universe is waiting for stars</p>
              <p className="mt-1 text-xs text-slate-400">
                Add a local music folder or explore Online Discovery to populate galaxies.
              </p>
            </div>
          </div>
        )}

        {selectedPlanet && (
          <div className="glass-elevated absolute bottom-4 right-4 z-20 w-72 rounded-2xl p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  {selectedPlanet.genre} Galaxy
                </div>
                <h3 className="text-lg font-bold text-white">{selectedPlanet.artistName}</h3>
                <p className="text-xs text-slate-400">{selectedPlanet.tracks.length} tracks</p>
              </div>
              <button
                onClick={() => {
                  const first = selectedPlanet.tracks[0]
                  if (first) void playTrack(first, selectedPlanet.tracks)
                }}
                className="flex h-10 w-10 items-center justify-center rounded-full text-black shadow-lg"
                style={{ background: 'var(--accent)' }}
                title="Play Artist"
              >
                <Play className="h-4 w-4 translate-x-0.5" fill="currentColor" />
              </button>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => onOpenArtist(selectedPlanet.artistName)}
                className="flex-1 rounded-lg bg-white/10 py-1.5 text-xs font-semibold hover:bg-white/20"
              >
                Open Artist Profile
              </button>
              <button
                onClick={() => setSelectedPlanet(null)}
                className="rounded-lg bg-white/5 px-3 py-1.5 text-xs text-slate-400 hover:bg-white/10"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
