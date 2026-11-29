import { Composition, Still } from "remotion";
import { Demo, FPS, durationInFrames } from "./Demo";
import { POSTS, Post } from "./Campaign";
import { Motion, MFPS, calculateMotionMetadata } from "./Motion";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="IzwiMotion" component={Motion} durationInFrames={300} fps={MFPS} width={1920} height={1080} defaultProps={{ durations: {} }} calculateMetadata={calculateMotionMetadata} />
    <Composition id="IzwiDemo" component={Demo} durationInFrames={durationInFrames} fps={FPS} width={1920} height={1080} />
    {Object.entries(POSTS).map(([id, props]) => <Still key={id} id={id} component={Post} defaultProps={props} width={1080} height={1350} />)}
  </>
);
