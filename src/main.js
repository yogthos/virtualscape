import './style.css'
import * as tf from '@tensorflow/tfjs'
import * as THREE from 'three'
import { FaceTracker } from './FaceTracker.js'
import { postProcessLandmarks } from './FaceLandmark68Net.js'
import { createRoom, ROOM_HEIGHT } from './room.js'
import { extractHeadPose } from './head-position.js'

const video = document.getElementById('video')
const canvas = document.getElementById('scene-canvas')
const landmarkCanvas = document.getElementById('landmark-canvas')
const landmarkCtx = landmarkCanvas.getContext('2d')
const status = document.getElementById('status')

// --- Three.js setup ---

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
renderer.setClearColor(0x1a1a2e)
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.0

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 50)

const tracker = new FaceTracker()

// --- Camera constants ---

const SCREEN_CENTER_Y = ROOM_HEIGHT / 2
const DEFAULT_CAM_Z = 5.0

// Position scale: maps normalized head offset to world units
const POS_X_SCALE = 3.0
const POS_Y_SCALE = 2.5
const POS_Z_BASE = 5.0

// Orientation scale: dampen head rotation for camera
const YAW_SCALE = 0.7
const PITCH_SCALE = 0.5

const LOOK_DISTANCE = 10

// Smoothing (frame-rate independent)
const SMOOTH_BASE = 0.4
const BASE_DT = 1 / 60

let smoothX = 0, smoothY = 0, smoothZ = DEFAULT_CAM_Z
let smoothYaw = 0, smoothPitch = 0
let lastFrameTime = 0

// --- Auto-calibration (captures neutral position AND orientation) ---
const CALIBRATION_FRAMES = 30
let calCount = 0
let calSumX = 0, calSumY = 0, calSumZ = 0, calSumYaw = 0, calSumPitch = 0
let neutralX = 0, neutralY = 0, neutralZ = 1, neutralYaw = 0, neutralPitch = 0
let calibrated = false

function calibrate(pose) {
  calSumX += pose.x
  calSumY += pose.y
  calSumZ += pose.z
  calSumYaw += pose.yaw
  calSumPitch += pose.pitch
  calCount++
  if (calCount >= CALIBRATION_FRAMES) {
    neutralX = calSumX / calCount
    neutralY = calSumY / calCount
    neutralZ = calSumZ / calCount
    neutralYaw = calSumYaw / calCount
    neutralPitch = calSumPitch / calCount
    calibrated = true
  }
}

let cachedAspect = window.innerWidth / window.innerHeight

function resize() {
  const w = window.innerWidth
  const h = window.innerHeight
  renderer.setSize(w, h)
  cachedAspect = w / h
  camera.aspect = cachedAspect
  camera.updateProjectionMatrix()
}
window.addEventListener('resize', resize)
resize()

function smoothFactor(dt) {
  return 1 - Math.pow(1 - SMOOTH_BASE, dt / BASE_DT)
}

// --- Update camera from head pose ---

function updateCamera(pose, dt) {
  const f = smoothFactor(dt)

  // Position: calibrated, scaled to world units
  const targetX = (pose.x - neutralX) * POS_X_SCALE
  const targetY = (pose.y - neutralY) * POS_Y_SCALE
  // Z INVERSE: closer face (pose.z > neutralZ) → smaller Z → camera closer to room
  const zRatio = Math.max(0.5, Math.min(2.0, pose.z / neutralZ))
  const targetZ = POS_Z_BASE / zRatio

  smoothX += (targetX - smoothX) * f
  smoothY += (targetY - smoothY) * f
  smoothZ += (targetZ - smoothZ) * f

  // Orientation: calibrated (subtract neutral) then dampened
  const targetYaw = (pose.yaw - neutralYaw) * YAW_SCALE
  const targetPitch = (pose.pitch - neutralPitch) * PITCH_SCALE
  smoothYaw += (targetYaw - smoothYaw) * f
  smoothPitch += (targetPitch - smoothPitch) * f

  // Clamp position
  const cx = Math.max(-3, Math.min(3, smoothX))
  const cy = Math.max(-2, Math.min(2, smoothY))
  const cz = Math.max(3, Math.min(8, smoothZ))

  camera.position.set(cx, SCREEN_CENTER_Y + cy, cz)

  // Look ahead with yaw/pitch rotation
  const yawRad = smoothYaw * Math.PI / 180
  const pitchRad = smoothPitch * Math.PI / 180

  camera.lookAt(
    cx + Math.sin(yawRad) * LOOK_DISTANCE,
    SCREEN_CENTER_Y + cy - Math.sin(pitchRad) * LOOK_DISTANCE,
    cz - Math.cos(yawRad) * LOOK_DISTANCE,
  )
}

// --- Face detection pipeline ---

const DETECT_INTERVAL = 500
const DETECT_INPUT_SIZE = 224
const LANDMARK_SIZE = 112
const BOX_EXPAND = 0.35 // generous expansion so landmarks stay valid during movement
const LANDMARK_SMOOTH = 0.5

const cropCanvas = document.createElement('canvas')
cropCanvas.width = LANDMARK_SIZE
cropCanvas.height = LANDMARK_SIZE
const cropCtx = cropCanvas.getContext('2d', { willReadFrequently: false })

let meanTensor = null
let cachedBox = null
let lastDetectTime = 0
let inferring = false
let smoothedLandmarks = null
let landmarkCanvasSized = false

function expandBox(box, factor, imgW, imgH) {
  const expandW = box.width * factor
  const expandH = box.height * factor
  const x = Math.max(0, box.x - expandW / 2)
  const y = Math.max(0, box.y - expandH / 2)
  return {
    x,
    y,
    width: Math.min(box.width + expandW, imgW - x),
    height: Math.min(box.height + expandH, imgH - y),
  }
}

async function detectBox() {
  const faces = await tracker.faceDetector.detect(video, {
    inputSize: DETECT_INPUT_SIZE,
    scoreThreshold: 0.5,
  })
  if (faces.length > 0) {
    cachedBox = expandBox(faces[0].box, BOX_EXPAND, video.videoWidth, video.videoHeight)
  } else {
    cachedBox = null
  }
}

async function fastLandmarks(box) {
  const x = Math.max(0, Math.floor(box.x))
  const y = Math.max(0, Math.floor(box.y))
  const w = Math.min(Math.floor(box.width), video.videoWidth - x)
  const h = Math.min(Math.floor(box.height), video.videoHeight - y)
  if (w <= 0 || h <= 0) return null

  const maxDim = Math.max(w, h)
  const scale = LANDMARK_SIZE / maxDim
  const destW = w * scale
  const destH = h * scale
  const destX = (LANDMARK_SIZE - destW) / 2
  const destY = (LANDMARK_SIZE - destH) / 2

  cropCtx.clearRect(0, 0, LANDMARK_SIZE, LANDMARK_SIZE)
  cropCtx.drawImage(video, x, y, w, h, destX, destY, destW, destH)

  if (!meanTensor) meanTensor = tf.keep(tf.tensor1d([122.782, 117.001, 104.298]))

  const preprocessed = tf.tidy(() => {
    const pixels = tf.browser.fromPixels(cropCanvas)
    return tf.div(tf.sub(pixels.expandDims(0).toFloat(), meanTensor), 255)
  })

  const output = tracker.landmarkNet.forward(preprocessed)
  preprocessed.dispose()

  const rawData = await output.data()
  output.dispose()

  return postProcessLandmarks(rawData, box, w, h)
}

async function runInference() {
  if (inferring || !tracker.isLoaded) return null
  inferring = true
  try {
    const now = performance.now()

    // Run detection when needed — don't skip landmarks on detection frames
    if (!cachedBox || now - lastDetectTime > DETECT_INTERVAL) {
      await detectBox()
      lastDetectTime = now
    }

    if (!cachedBox) return null

    // Always run landmarks
    const rawLandmarks = await fastLandmarks(cachedBox)
    if (!rawLandmarks) return null

    if (!smoothedLandmarks) {
      smoothedLandmarks = rawLandmarks.map(p => ({ x: p.x, y: p.y }))
    } else {
      for (let i = 0; i < 68; i++) {
        smoothedLandmarks[i].x += (rawLandmarks[i].x - smoothedLandmarks[i].x) * LANDMARK_SMOOTH
        smoothedLandmarks[i].y += (rawLandmarks[i].y - smoothedLandmarks[i].y) * LANDMARK_SMOOTH
      }
    }

    const landmarks = smoothedLandmarks.map(p => ({ x: p.x, y: p.y }))
    const pose = extractHeadPose(landmarks, video.videoWidth, video.videoHeight)

    return { landmarks, pose }
  } catch (e) {
    console.error('Detection error:', e)
    return null
  } finally {
    inferring = false
  }
}

let lastResult = null

// --- Debug overlay (toggle with 'd' key) ---

const debug = document.getElementById('debug')
let showDebug = false
document.addEventListener('keydown', e => {
  if (e.key === 'd') {
    showDebug = !showDebug
    debug.classList.toggle('hidden', !showDebug)
  }
})

function updateDebug(pose) {
  if (!showDebug) return
  const f = v => (v >= 0 ? '+' : '') + v.toFixed(2)
  const lines = [
    `pos  x:${f(pose.x)} y:${f(pose.y)} z:${f(pose.z)}`,
    `face yaw:${f(pose.yaw)} pitch:${f(pose.pitch)}`,
    `neut yaw:${f(neutralYaw)} pitch:${f(neutralPitch)}`,
    `cam  x:${f(smoothX)} y:${f(smoothY)} z:${f(smoothZ)}`,
    `look yaw:${f(smoothYaw)} pitch:${f(smoothPitch)}`,
  ]
  if (!calibrated) lines.push(`calibrating ${calCount}/${CALIBRATION_FRAMES}`)
  debug.textContent = lines.join('\n')
}

function drawLandmarks(landmarks) {
  if (!landmarks || !video.videoWidth) return

  if (!landmarkCanvasSized) {
    landmarkCanvas.width = video.videoWidth
    landmarkCanvas.height = video.videoHeight
    landmarkCanvasSized = true
  }
  landmarkCtx.clearRect(0, 0, landmarkCanvas.width, landmarkCanvas.height)

  const nose = landmarks[30]
  const le = landmarks[36]
  const re = landmarks[45]

  // Triangle
  landmarkCtx.strokeStyle = 'rgba(255,255,0,0.6)'
  landmarkCtx.lineWidth = 1
  landmarkCtx.beginPath()
  landmarkCtx.moveTo(nose.x, nose.y)
  landmarkCtx.lineTo(le.x, le.y)
  landmarkCtx.lineTo(re.x, re.y)
  landmarkCtx.closePath()
  landmarkCtx.stroke()

  // Nose (green)
  landmarkCtx.fillStyle = '#0f0'
  landmarkCtx.beginPath()
  landmarkCtx.arc(nose.x, nose.y, 3, 0, Math.PI * 2)
  landmarkCtx.fill()

  // Eyes (cyan)
  landmarkCtx.fillStyle = '#0ff'
  for (const p of [le, re]) {
    landmarkCtx.beginPath()
    landmarkCtx.arc(p.x, p.y, 2.5, 0, Math.PI * 2)
    landmarkCtx.fill()
  }
}

// --- Main loop ---

function loop(now) {
  requestAnimationFrame(loop)

  const dt = lastFrameTime ? (now - lastFrameTime) / 1000 : BASE_DT
  lastFrameTime = now

  runInference().then(result => {
    if (result) lastResult = result
  })

  if (lastResult) {
    const pose = lastResult.pose

    if (!calibrated) {
      calibrate(pose)
      camera.position.set(0, SCREEN_CENTER_Y, DEFAULT_CAM_Z)
      camera.lookAt(0, SCREEN_CENTER_Y, 0)
    } else {
      updateCamera(pose, dt)
    }

    updateDebug(pose)
    drawLandmarks(lastResult.landmarks)
  } else {
    camera.position.set(0, SCREEN_CENTER_Y, DEFAULT_CAM_Z)
    camera.lookAt(0, SCREEN_CENTER_Y, 0)
  }

  renderer.render(scene, camera)
}

// --- Init ---

async function init() {
  try {
    await tf.setBackend('webgl')
    await tf.ready()

    status.textContent = 'Loading face detection models...'
    await tracker.loadModels('/models/')

    status.textContent = 'Building scene...'
    createRoom(scene, renderer)

    status.textContent = 'Starting camera...'
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 320, height: 240, facingMode: 'user' },
    })
    video.srcObject = stream

    await new Promise((resolve, reject) => {
      if (video.readyState >= 2) {
        resolve()
        return
      }
      video.addEventListener('loadeddata', resolve, { once: true })
      video.addEventListener('error', reject, { once: true })
    })
    await video.play()

    camera.position.set(0, SCREEN_CENTER_Y, DEFAULT_CAM_Z)
    camera.lookAt(0, SCREEN_CENTER_Y, 0)

    status.textContent = 'Calibrating — look straight at the screen...'
    setTimeout(() => {
      if (calibrated) {
        status.textContent = 'Move your head to look around'
        setTimeout(() => status.classList.add('hidden'), 2000)
      }
    }, 3000)

    requestAnimationFrame(loop)
  } catch (err) {
    status.textContent = 'Error: ' + err.message
    console.error(err)
  }
}

init()
