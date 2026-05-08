import {
  HandLandmarker,
  FilesetResolver,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';
import { GestureEstimator } from 'fingerpose';
import { aslGestures } from './asl-gestures';

let handLandmarker: HandLandmarker | null = null;
let estimator: GestureEstimator | null = null;
let initPromise: Promise<void> | null = null;

const WASM_BASE =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const FINGERPOSE_THRESHOLD = 8.5; // out of 10

export function initRecognizer(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const vision = await FilesetResolver.forVisionTasks(WASM_BASE);
    handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: MODEL_URL,
        delegate: 'GPU',
      },
      numHands: 1,
      runningMode: 'VIDEO',
    });
    estimator = new GestureEstimator(aslGestures);
  })();
  return initPromise;
}

export interface RecognitionResult {
  landmarks: NormalizedLandmark[] | null;
  gesture: string | null;
  confidence: number;
}

export function detectFrame(
  video: HTMLVideoElement,
  timestampMs: number
): RecognitionResult {
  if (!handLandmarker || !estimator) {
    return { landmarks: null, gesture: null, confidence: 0 };
  }
  const result = handLandmarker.detectForVideo(video, timestampMs);
  if (!result.landmarks || result.landmarks.length === 0) {
    return { landmarks: null, gesture: null, confidence: 0 };
  }

  const lm = result.landmarks[0];
  const fpLandmarks = lm.map((p) => [p.x, p.y, p.z]);

  const est = estimator.estimate(fpLandmarks, FINGERPOSE_THRESHOLD);
  if (!est.gestures || est.gestures.length === 0) {
    return { landmarks: lm, gesture: null, confidence: 0 };
  }

  const best = est.gestures.reduce((a, b) => (a.score > b.score ? a : b));
  return { landmarks: lm, gesture: best.name, confidence: best.score / 10 };
}

// MediaPipe hand connection edges (pairs of landmark indices)
export const HAND_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];
