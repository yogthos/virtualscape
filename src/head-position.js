// Derive camera pose (position + orientation) from three tracked points:
// nose tip (landmark 30), left eye (36), right eye (45).
//
// Position: eye midpoint → where the head is in the frame
// Orientation: nose-to-eye geometry → which way the head is facing

export function extractHeadPose(landmarks, videoWidth, videoHeight) {
  const nose = landmarks[30]
  const le = landmarks[36] // right eye outer corner (right side of image)
  const re = landmarks[45] // left eye outer corner

  const eyeMidX = (le.x + re.x) / 2
  const eyeMidY = (le.y + re.y) / 2
  const eyeDist = Math.sqrt((re.x - le.x) ** 2 + (re.y - le.y) ** 2)

  // --- Position (normalized [-1, 1]) ---
  // Negate: raw video not mirrored, user right → face left → negate for +X
  const x = -((eyeMidX / videoWidth) * 2 - 1)
  const y = -((eyeMidY / videoHeight) * 2 - 1)
  const z = eyeDist / (videoWidth * 0.15) // >1 = closer

  // --- Orientation (degrees) ---
  // Yaw: nose horizontal offset from eye midpoint
  //   positive = nose left of eyes in video = user turned right
  const yaw = eyeDist > 0 ? ((eyeMidX - nose.x) / eyeDist) * 30 : 0
  // Pitch: nose vertical offset from eye midpoint
  //   positive = nose below eyes more than normal = user looking down
  const pitch = eyeDist > 0 ? ((nose.y - eyeMidY) / eyeDist) * 30 : 0

  return { x, y, z, yaw, pitch }
}
