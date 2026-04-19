const MEDIAPIPE_VERSION = "0.10.14";
const TASKS_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}`;
const MODEL_ASSET_PATH =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export class HandTrackerController {
  constructor(videoElement, onUpdate) {
    this.videoElement = videoElement;
    this.onUpdate = onUpdate;
    this.handLandmarker = null;
    this.stream = null;
    this.animationFrame = 0;
    this.running = false;
    this.smoothing = 0.68;
    this.deadZone = 0.03;
    this.smoothedPoint = null;
    this.lastVideoTime = -1;
  }

  async ensureModel() {
    if (this.handLandmarker) {
      return;
    }

    const { FilesetResolver, HandLandmarker } = await import(
      `${TASKS_BASE}`
    );

    const vision = await FilesetResolver.forVisionTasks(`${TASKS_BASE}/wasm`);
    this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: MODEL_ASSET_PATH
      },
      runningMode: "VIDEO",
      numHands: 1
    });
  }

  setSmoothing(value) {
    this.smoothing = Number(value);
  }

  setDeadZone(value) {
    this.deadZone = Number(value);
  }

  async start() {
    if (this.running) {
      return;
    }

    await this.ensureModel();
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        facingMode: "user"
      }
    });
    this.videoElement.srcObject = this.stream;
    await this.videoElement.play();

    this.running = true;
    this.lastVideoTime = -1;
    this.loop();
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.animationFrame);
    this.animationFrame = 0;

    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
    }

    this.stream = null;
    this.videoElement.srcObject = null;
    this.lastVideoTime = -1;
    this.onUpdate({ x: 0, y: 0, present: false, confidence: 0 });
  }

  loop = () => {
    if (!this.running || !this.handLandmarker) {
      return;
    }

    if (this.videoElement.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.videoElement.currentTime;
      const results = this.handLandmarker.detectForVideo(
        this.videoElement,
        performance.now()
      );

      const landmarks = results.landmarks?.[0];
      if (!landmarks) {
        this.onUpdate({ x: 0, y: 0, present: false, confidence: 0 });
      } else {
        const fingertip = landmarks[8];
        const mirrored = { x: 1 - fingertip.x, y: fingertip.y };
        const nextPoint = this.smoothedPoint
          ? {
              x:
                this.smoothedPoint.x * this.smoothing +
                mirrored.x * (1 - this.smoothing),
              y:
                this.smoothedPoint.y * this.smoothing +
                mirrored.y * (1 - this.smoothing)
            }
          : mirrored;

        if (!this.smoothedPoint || distance(this.smoothedPoint, nextPoint) >= this.deadZone) {
          this.smoothedPoint = nextPoint;
        }

        const handednessScore =
          results.handednesses?.[0]?.[0]?.score ??
          results.handedness?.[0]?.[0]?.score ??
          1;

        this.onUpdate({
          x: this.smoothedPoint.x,
          y: this.smoothedPoint.y,
          present: true,
          confidence: handednessScore
        });
      }
    }

    this.animationFrame = requestAnimationFrame(this.loop);
  };
}
