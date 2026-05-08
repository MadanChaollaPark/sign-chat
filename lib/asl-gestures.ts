import {
  GestureDescription,
  Finger,
  FingerCurl,
  FingerDirection,
} from 'fingerpose';

// Static ASL letter shapes that are reliably distinguishable with rule-based
// curl/direction matching. Skipping letters that are visually similar variants
// of a fist (M/N/S/T) or that require motion (J/Z), and the trickier nuanced
// shapes (E/G/H/K/P/Q/R/X/U).

const FINGERS = [Finger.Thumb, Finger.Index, Finger.Middle, Finger.Ring, Finger.Pinky];
const NON_THUMB = [Finger.Index, Finger.Middle, Finger.Ring, Finger.Pinky];

// A — thumb up, four fingers curled into a fist
const A = new GestureDescription('A');
A.addCurl(Finger.Thumb, FingerCurl.NoCurl, 1.0);
A.addDirection(Finger.Thumb, FingerDirection.VerticalUp, 0.7);
A.addDirection(Finger.Thumb, FingerDirection.DiagonalUpLeft, 0.7);
A.addDirection(Finger.Thumb, FingerDirection.DiagonalUpRight, 0.7);
for (const f of NON_THUMB) {
  A.addCurl(f, FingerCurl.FullCurl, 1.0);
}

// B — thumb tucked across palm, four fingers extended upward
const B = new GestureDescription('B');
B.addCurl(Finger.Thumb, FingerCurl.HalfCurl, 1.0);
B.addCurl(Finger.Thumb, FingerCurl.FullCurl, 0.5);
for (const f of NON_THUMB) {
  B.addCurl(f, FingerCurl.NoCurl, 1.0);
  B.addDirection(f, FingerDirection.VerticalUp, 1.0);
}

// C — all five fingers in a curved half-curl (C-shape)
const C = new GestureDescription('C');
for (const f of FINGERS) {
  C.addCurl(f, FingerCurl.HalfCurl, 1.0);
}

// D — index up, others curled, thumb meets middle (we approximate)
const D = new GestureDescription('D');
D.addCurl(Finger.Thumb, FingerCurl.HalfCurl, 1.0);
D.addCurl(Finger.Index, FingerCurl.NoCurl, 1.0);
D.addDirection(Finger.Index, FingerDirection.VerticalUp, 1.0);
for (const f of [Finger.Middle, Finger.Ring, Finger.Pinky]) {
  D.addCurl(f, FingerCurl.FullCurl, 1.0);
}

// F — thumb & index pinch (approximated as both half-curled), others extended
const F = new GestureDescription('F');
F.addCurl(Finger.Thumb, FingerCurl.HalfCurl, 1.0);
F.addCurl(Finger.Index, FingerCurl.HalfCurl, 1.0);
for (const f of [Finger.Middle, Finger.Ring, Finger.Pinky]) {
  F.addCurl(f, FingerCurl.NoCurl, 1.0);
  F.addDirection(f, FingerDirection.VerticalUp, 1.0);
}

// I — pinky extended, all others curled
const I = new GestureDescription('I');
I.addCurl(Finger.Pinky, FingerCurl.NoCurl, 1.0);
I.addDirection(Finger.Pinky, FingerDirection.VerticalUp, 1.0);
for (const f of [Finger.Thumb, Finger.Index, Finger.Middle, Finger.Ring]) {
  I.addCurl(f, FingerCurl.FullCurl, 1.0);
}

// L — thumb out horizontally, index up vertically (right-angle), others curled
const L = new GestureDescription('L');
L.addCurl(Finger.Thumb, FingerCurl.NoCurl, 1.0);
L.addDirection(Finger.Thumb, FingerDirection.HorizontalLeft, 1.0);
L.addDirection(Finger.Thumb, FingerDirection.HorizontalRight, 1.0);
L.addCurl(Finger.Index, FingerCurl.NoCurl, 1.0);
L.addDirection(Finger.Index, FingerDirection.VerticalUp, 1.0);
for (const f of [Finger.Middle, Finger.Ring, Finger.Pinky]) {
  L.addCurl(f, FingerCurl.FullCurl, 1.0);
}

// V — index and middle extended (also matches U; acceptable trade-off)
const V = new GestureDescription('V');
V.addCurl(Finger.Thumb, FingerCurl.HalfCurl, 1.0);
V.addCurl(Finger.Index, FingerCurl.NoCurl, 1.0);
V.addDirection(Finger.Index, FingerDirection.VerticalUp, 1.0);
V.addCurl(Finger.Middle, FingerCurl.NoCurl, 1.0);
V.addDirection(Finger.Middle, FingerDirection.VerticalUp, 1.0);
V.addCurl(Finger.Ring, FingerCurl.FullCurl, 1.0);
V.addCurl(Finger.Pinky, FingerCurl.FullCurl, 1.0);

// W — index, middle, ring extended; thumb and pinky curled
const W = new GestureDescription('W');
W.addCurl(Finger.Thumb, FingerCurl.HalfCurl, 1.0);
for (const f of [Finger.Index, Finger.Middle, Finger.Ring]) {
  W.addCurl(f, FingerCurl.NoCurl, 1.0);
  W.addDirection(f, FingerDirection.VerticalUp, 1.0);
}
W.addCurl(Finger.Pinky, FingerCurl.FullCurl, 1.0);

// Y — thumb out + pinky out, three middle fingers curled ("hang loose")
const Y = new GestureDescription('Y');
Y.addCurl(Finger.Thumb, FingerCurl.NoCurl, 1.0);
Y.addDirection(Finger.Thumb, FingerDirection.HorizontalLeft, 1.0);
Y.addDirection(Finger.Thumb, FingerDirection.HorizontalRight, 1.0);
Y.addDirection(Finger.Thumb, FingerDirection.DiagonalUpLeft, 0.7);
Y.addDirection(Finger.Thumb, FingerDirection.DiagonalUpRight, 0.7);
Y.addCurl(Finger.Pinky, FingerCurl.NoCurl, 1.0);
Y.addDirection(Finger.Pinky, FingerDirection.VerticalUp, 1.0);
for (const f of [Finger.Index, Finger.Middle, Finger.Ring]) {
  Y.addCurl(f, FingerCurl.FullCurl, 1.0);
}

// SPACE — open palm, all five fingers extended (the "5" handshape)
const SPACE = new GestureDescription('␣');
for (const f of FINGERS) {
  SPACE.addCurl(f, FingerCurl.NoCurl, 1.0);
  SPACE.addDirection(f, FingerDirection.VerticalUp, 0.7);
}

export const aslGestures = [A, B, C, D, F, I, L, V, W, Y, SPACE];

export const SUPPORTED_LETTERS = ['A', 'B', 'C', 'D', 'F', 'I', 'L', 'V', 'W', 'Y'];
