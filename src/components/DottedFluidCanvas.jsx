import { useEffect, useRef } from 'react'

/**
 * Interactive Dotted Fluid Vector-Field Simulation
 * - Regular, disciplined coordinate matrix of points (blueprint / engineering substrate)
 * - Fluid velocity & wave displacement: cursor sweeps inject momentum into the vector field
 * - Surface-tension elastic return with natural viscosity and ripple dispersion
 * - 60fps canvas, hardware-accelerated, zero external dependencies
 */
export function DottedFluidCanvas() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animId = null
    let width = 0
    let height = 0

    // Grid points storage
    const SPACING = 34 // Generous, calm grid spacing
    let cols = 0
    let rows = 0
    let points = []

    function initGrid() {
      const parent = canvas.parentElement
      if (!parent) return
      const rect = parent.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas.width = width * dpr
      canvas.height = height * dpr
      ctx.scale(dpr, dpr)

      cols = Math.ceil(width / SPACING) + 2
      rows = Math.ceil(height / SPACING) + 2

      points = []
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const originX = (c - 1) * SPACING
          const originY = (r - 1) * SPACING
          points.push({
            originX,
            originY,
            x: originX,
            y: originY,
            vx: 0,
            vy: 0,
          })
        }
      }
    }

    initGrid()
    window.addEventListener('resize', initGrid)

    // Pointer state with velocity
    const pointer = {
      x: -1000,
      y: -1000,
      vx: 0,
      vy: 0,
      active: false,
    }

    function onPointerMove(e) {
      const rect = canvas.getBoundingClientRect()
      const clientX = e.clientX ?? (e.touches && e.touches[0]?.clientX)
      const clientY = e.clientY ?? (e.touches && e.touches[0]?.clientY)
      if (clientX === undefined || clientY === undefined) return

      const currX = clientX - rect.left
      const currY = clientY - rect.top

      if (pointer.active) {
        pointer.vx = currX - pointer.x
        pointer.vy = currY - pointer.y
      } else {
        pointer.vx = 0
        pointer.vy = 0
      }

      pointer.x = currX
      pointer.y = currY
      pointer.active = true
    }

    function onPointerLeave() {
      pointer.active = false
      pointer.x = -1000
      pointer.y = -1000
      pointer.vx = 0
      pointer.vy = 0
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave)
    window.addEventListener('touchmove', onPointerMove, { passive: true })
    window.addEventListener('touchend', onPointerLeave)

    // Simulation parameters: calm, subtle, high-damping
    const RADIUS_INFLUENCE = 85
    const SPRING_STIFFNESS = 0.03
    const DAMPING = 0.82

    function render() {
      ctx.clearRect(0, 0, width, height)

      // Smooth decay of pointer momentum
      pointer.vx *= 0.85
      pointer.vy *= 0.85

      const pX = pointer.x
      const pY = pointer.y
      const pVx = pointer.vx
      const pVy = pointer.vy
      const pActive = pointer.active

      for (let i = 0; i < points.length; i++) {
        const pt = points[i]

        // 1. Subtle fluid nudge from pointer
        if (pActive) {
          const dx = pt.x - pX
          const dy = pt.y - pY
          const dist = Math.hypot(dx, dy)

          if (dist < RADIUS_INFLUENCE && dist > 0) {
            const factor = Math.cos((dist / RADIUS_INFLUENCE) * (Math.PI / 2))
            const push = factor * 1.8 // Gentle deflection, not aggressive
            const nx = dx / dist
            const ny = dy / dist

            pt.vx += nx * push + pVx * factor * 0.08
            pt.vy += ny * push + pVy * factor * 0.08
          }
        }

        // 2. Spring return to rest position
        const ox = pt.originX - pt.x
        const oy = pt.originY - pt.y
        pt.vx += ox * SPRING_STIFFNESS
        pt.vy += oy * SPRING_STIFFNESS

        // 3. High viscosity damping
        pt.vx *= DAMPING
        pt.vy *= DAMPING

        pt.x += pt.vx
        pt.y += pt.vy

        // Current displacement distance from rest
        const disp = Math.hypot(pt.x - pt.originX, pt.y - pt.originY)

        // 4. Draw dot: calm graphite matrix with refined subtle alpha
        const currentRadius = 1.05 + Math.min(0.6, disp * 0.04)
        const alpha = Math.min(0.35, 0.12 + disp * 0.03)

        ctx.beginPath()
        ctx.arc(pt.x, pt.y, currentRadius, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(238, 240, 245, ${alpha})`
        ctx.fill()
      }

      animId = requestAnimationFrame(render)
    }

    animId = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', initGrid)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('touchmove', onPointerMove)
      window.removeEventListener('touchend', onPointerLeave)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full pointer-events-auto touch-none"
      style={{ touchAction: 'none' }}
    />
  )
}
