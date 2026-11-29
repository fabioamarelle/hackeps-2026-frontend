import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import jsQR from 'jsqr'

export function QRCodeModal({ code, className, onClose }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    if (canvasRef.current && code) {
      QRCode.toCanvas(canvasRef.current, code, {
        width: 192,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff',
        },
      }).catch(() => {})
    }
  }, [code])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="surface-card w-full max-w-xs rounded-xl p-6 shadow-2xl text-center border border-[rgba(238,240,245,0.08)]">
        <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-3 mb-4">
          <h3 className="text-xs font-semibold text-[#eef0f5]">Class QR Code</h3>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            className="flex h-5 w-5 items-center justify-center rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 hover:text-rose-300 transition-colors text-xs font-semibold"
          >
            &times;
          </button>
        </div>

        <p className="text-xs text-[#a3a9b8] mb-3">
          Students can scan this QR code to join <span className="text-[#eef0f5] font-medium">{className}</span> instantly.
        </p>

        <div className="flex justify-center bg-white p-3 rounded-lg mx-auto w-fit shadow-md">
          <canvas ref={canvasRef} className="block" />
        </div>

        <div className="mt-4 inline-block font-mono text-sm tracking-wider font-semibold text-[#38bdf8] bg-[#11141c] border border-[rgba(238,240,245,0.08)] px-3 py-1 rounded">
          {code}
        </div>
      </div>
    </div>
  )
}

export function QRScannerModal({ onScanSuccess, onClose }) {
  const videoRef = useRef(null)
  const [cameraActive, setCameraActive] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const scanningRef = useRef(true)

  useEffect(() => {
    scanningRef.current = true
    let stream = null

    async function startCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        })
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.setAttribute('playsinline', 'true')
          await videoRef.current.play()
          setCameraActive(true)
          requestAnimationFrame(tick)
        }
      } catch (err) {
        setErrorMsg('Camera access unavailable or denied. You can still upload a QR image.')
      }
    }

    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')

    function tick() {
      if (!scanningRef.current) return
      if (videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
        canvas.height = videoRef.current.videoHeight
        canvas.width = videoRef.current.videoWidth
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height)
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        })
        if (code && code.data) {
          scanningRef.current = false
          onScanSuccess(code.data.trim())
          return
        }
      }
      requestAnimationFrame(tick)
    }

    startCamera()

    return () => {
      scanningRef.current = false
      if (stream) {
        stream.getTracks().forEach((track) => track.stop())
      }
    }
  }, [onScanSuccess])

  function handleFileUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0)
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const code = jsQR(imageData.data, imageData.width, imageData.height)
        if (code && code.data) {
          onScanSuccess(code.data.trim())
        } else {
          setErrorMsg('No valid QR code found in uploaded image.')
        }
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="surface-card w-full max-w-sm rounded-xl p-5 shadow-2xl border border-[rgba(238,240,245,0.08)]">
        <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-3 mb-3">
          <h3 className="text-xs font-semibold text-[#eef0f5]">Scan Class QR Code</h3>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            className="flex h-5 w-5 items-center justify-center rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 hover:text-rose-300 transition-colors text-xs font-semibold"
          >
            &times;
          </button>
        </div>

        <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-[#07080d] border border-[rgba(238,240,245,0.1)] flex items-center justify-center">
          <video ref={videoRef} className="h-full w-full object-cover" />
          {!cameraActive && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-xs text-[#7a8296]">
              <span className="mb-2">Camera starting or unavailable...</span>
            </div>
          )}
          {/* Scanning crosshair guide */}
          <div className="pointer-events-none absolute h-44 w-44 rounded-lg border-2 border-dashed border-[#38bdf8]/60" />
        </div>

        {errorMsg && (
          <p className="mt-2 text-[11px] text-rose-400 text-center">{errorMsg}</p>
        )}

        <div className="mt-3 flex items-center justify-between text-xs">
          <label className="cursor-pointer text-[#38bdf8] hover:underline flex items-center gap-1">
            <span>Upload QR image</span>
            <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
          </label>

          <button
            type="button"
            onClick={onClose}
            className="rounded border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-3 py-1 text-xs text-[#a3a9b8]"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
