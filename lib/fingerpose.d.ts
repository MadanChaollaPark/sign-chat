declare module 'fingerpose' {
  export class GestureEstimator {
    constructor(gestures: GestureDescription[]);
    estimate(
      landmarks: number[][],
      minScore: number
    ): {
      gestures: { name: string; score: number }[];
      poseData: unknown;
    };
  }

  export class GestureDescription {
    constructor(name: string);
    addCurl(finger: number, curl: number, confidence?: number): void;
    addDirection(finger: number, direction: number, confidence?: number): void;
  }

  export const Finger: {
    Thumb: number;
    Index: number;
    Middle: number;
    Ring: number;
    Pinky: number;
  };

  export const FingerCurl: {
    NoCurl: number;
    HalfCurl: number;
    FullCurl: number;
  };

  export const FingerDirection: {
    VerticalUp: number;
    VerticalDown: number;
    HorizontalLeft: number;
    HorizontalRight: number;
    DiagonalUpLeft: number;
    DiagonalUpRight: number;
    DiagonalDownLeft: number;
    DiagonalDownRight: number;
  };
}
