import { useEffect, useRef } from 'react'

/**
 * Interactive Mercury/Liquid Droplet Physics Canvas
 * - Real-time smooth metaball / fluid droplet simulation with surface tension & velocity damping
 * - Cursor & touch collision, momentum deformation, elastic rebound
 * - Optimized 60fps canvas rendering with zero external dependencies
 */
export function MercuryCanvas() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animId = null
    let width = 0
    let height = 0

    // High DPI sizing
    function handleResize() {
      const parent = canvas.parentElement
      if (!parent) return
      const rect = parent.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas.width = width * dpr
      canvas.height = height * dpr
      ctx.scale(dpr, dpr)
    }
    handleResize()
    window.addEventListener('resize', handleResize)

    // Droplets configuration
    const NUM_DROPS = 14
    const drops = []

    for (let i = 0; i < NUM_DROPS; i++) {
      const radius = 24 + Math.random() * 38
      drops.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 1.2,
        vy: (Math.random() - 0.5) * 1.2,
        baseRadius: radius,
        radius: radius,
        targetRadius: radius,
        wobblePhase: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.04 + Math.random() * 0.04,
        mass: radius * 0.8,
        // Highlights & specularity
        hue: 200 + Math.random() * 30, // subtle cool steel tint
      })
    }

    // Pointer state
    const pointer = {
      x: -1000,
      y: -1000,
      vx: 0,
      vy: 0,
      prevX: -1000,
      prevY: -1000,
      isDown: false,
      active: false,
    }

    function onPointerMove(e) {
      const rect = canvas.getBoundingClientRect()
      const clientX = e.clientX ?? (e.touches && e.touches[0]?.clientX)
      const clientY = e.clientY ?? (e.touches && e.touches[0]?.clientY)
      if (clientX === undefined || clientY === undefined) return

      const currentX = clientX - rect.left
      const currentY = clientY - rect.top

      if (pointer.active) {
        pointer.vx = currentX - pointer.x
        pointer.vy = currentY - pointer.y
      }
      pointer.x = currentX
      pointer.y = currentY
      pointer.active = true
    }

    function onPointerLeave() {
      pointer.active = false
      pointer.x = -1000
      pointer.y = -1000
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave)
    window.addEventListener('touchmove', onPointerMove, { passive: true })
    window.addEventListener('touchend', onPointerLeave)

    // Render loop
    let lastTime = performance.now()

    function render(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      ctx.clearRect(0, 0, width, height)

      // Friction & pointer decay
      pointer.vx *= 0.88
      pointer.vy *= 0.88

      // Physics update: droplet-droplet interactions & boundaries
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i]

        d.wobblePhase += d.wobbleSpeed

        // Soft cursor repulsion & momentum transfer
        if (pointer.active) {
          const dx = d.x - pointer.x
          const dy = d.y - pointer.y
          const dist = Math.hypot(dx, dy)
          const influence = d.radius + 70

          if (dist < influence && dist > 0) {
            const force = (1 - dist / influence) * 12
            const nx = dx / dist
            const ny = dy / dist

            d.vx += nx * force + pointer.vx * 0.25
            d.vy += ny * force + pointer.vy * 0.25
            // Elastic squeeze on impact
            d.radius = Math.max(d.baseRadius * 0.65, d.baseRadius * (1 - (1 - dist / influence) * 0.4))
          }
        }

        // Inter-droplet collision & soft surface tension coalescing
        for (let j = i + 1; j < drops.length; j++) {
          const other = drops[j]
          const dx = other.x - d.x
          const dy = other.y - d.y
          const dist = Math.hypot(dx, dy)
          const minDist = d.radius + other.radius

          if (dist < minDist && dist > 0) {
            const overlap = minDist - dist
            const nx = dx / dist
            const ny = dy / dist

            // Soft elastic repulsion
            const totalMass = d.mass + other.mass
            const m1 = other.mass / totalMass
            const m2 = d.mass / totalMass

            d.x -= nx * overlap * m1 * 0.6
            d.y -= ny * overlap * m1 * 0.6
            other.x += nx * overlap * m2 * 0.6
            other.y += ny * overlap * m2 * 0.6

            // Velocity damping
            const rvx = other.vx - d.vx
            const rvy = other.vy - d.vy
            const velAlongNormal = rvx * nx + rvy * ny

            if (velAlongNormal < 0) {
              const restitution = 0.55
              const impulse = -(1 + restitution) * velAlongNormal * 0.5
              d.vx -= nx * impulse * m1
              d.vy -= ny * impulse * m1
              other.vx += nx * impulse * m2
              other.vy += ny * impulse * m2
            }
          }
        }

        // Return radius to base with springiness
        d.radius += (d.baseRadius - d.radius) * 0.08

        // Ambient gentle drift & damping
        d.vx *= 0.985
        d.vy *= 0.985
        d.x += d.vx
        d.y += d.vy

        // Boundaries with bounce
        const pad = d.radius
        if (d.x < pad) {
          d.x = pad
          d.vx *= -0.7
        } else if (d.x > width - pad) {
          d.x = width - pad
          d.vx *= -0.7
        }
        if (d.y < pad) {
          d.y = pad
          d.vy *= -0.7
        } else if (d.y > height - pad) {
          d.y = height - pad
          d.vy *= -0.7
        }

        // Draw individual Mercury droplet with organic refraction & liquid glow
        const wobble = Math.sin(d.wobblePhase) * 2.5
        const currentR = Math.max(10, d.radius + wobble)

        // Radial gradient for metallic mercury / dark refractive depth
        const grad = ctx.createRadialGradient(
          d.x - currentR * 0.35,
          d.y - currentR * 0.35,
          currentR * 0.1,
          d.x,
          d.y,
          currentR
        )
        // High-end metallic liquid lighting: specular rim, deep chrome body, ambient reflection
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.45)')
        grad.addColorStop(0.25, 'rgba(200, 225, 245, 0.22)')
        grad.addColorStop(0.65, 'rgba(30, 42, 58, 0.5)')
        grad.addColorStop(0.92, 'rgba(12, 17, 26, 0.85)')
        grad.addColorStop(1, 'rgba(56, 189, 248, 0.35)') // Electric cyan surface tension edge

        ctx.beginPath()
        ctx.arc(d.x, d.y, currentR, 0, Math.PI * 2)
        ctx.fillStyle = grad
        ctx.fill()

        // Subtle specular highlight on top curvature
        ctx.beginPath()
        ctx.ellipse(
          d.x - currentR * 0.3,
          d.y - currentR * 0.35,
          currentR * 0.28,
          currentR * 0.14,
          Math.PI / 4,
          0,
          Math.PI * 2
        )
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'
        ctx.fill()

        // Outer meniscus ring
        ctx.beginPath()
        ctx.arc(d.x, d.y, currentR, 0, Math.PI * 2)
        ctx.strokeStyle = 'rgba(238, 240, 245, 0.12)'
        ctx.lineWidth = 1
        ctx.stroke()
      }

      animId = requestAnimationFrame(render)
    }

    animId = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', handleResize)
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
