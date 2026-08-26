import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";

export default function SceneEffects() {
  return (
    <>
      <EffectComposer multisampling={0}>
        <Bloom intensity={1.1} luminanceThreshold={0.25} luminanceSmoothing={0.85} mipmapBlur />
        <Vignette eskil={false} offset={0.18} darkness={0.9} />
      </EffectComposer>
    </>
  );
}
