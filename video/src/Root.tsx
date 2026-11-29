import { Composition, Still } from "remotion";
import { Demo, FPS, durationInFrames } from "./Demo";
import { POSTS, Post } from "./Campaign";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="IzwiDemo" component={Demo} durationInFrames={durationInFrames} fps={FPS} width={1920} height={1080} />
    {Object.entries(POSTS).map(([id, props]) => <Still key={id} id={id} component={Post} defaultProps={props} width={1080} height={1350} />)}
  </>
);
